const Domain = require('../models/Domain');
const User = require('../models/User');
const { runTestCases } = require('../utils/codeExecutor');
const { generateCertificate } = require('../utils/certificateGenerator');
const path = require('path');
const fs = require('fs');

// @desc    Get all domains
// @route   GET /api/student/domains
// @access  Private (Student)
exports.getAllDomains = async (req, res) => {
    try {
        const domains = await Domain.find({ isActive: true }).select('-mcqQuestions.correctAnswer');

        res.status(200).json({
            success: true,
            count: domains.length,
            domains
        });
    } catch (error) {
        console.error('Get domains error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching domains',
            error: error.message
        });
    }
};

// @desc    Get domain by ID
// @route   GET /api/student/domains/:id
// @access  Private (Student)
exports.getDomainById = async (req, res) => {
    try {
        const domain = await Domain.findById(req.params.id);

        if (!domain) {
            return res.status(404).json({
                success: false,
                message: 'Domain not found'
            });
        }

        // Increment popularity
        domain.popularity += 1;
        await domain.save();

        // Don't send correct answers for MCQs
        const domainData = domain.toObject();
        domainData.mcqQuestions = domainData.mcqQuestions.map(q => ({
            _id: q._id,
            question: q.question,
            options: q.options
        }));

        res.status(200).json({
            success: true,
            domain: domainData
        });
    } catch (error) {
        console.error('Get domain error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching domain',
            error: error.message
        });
    }
};

// @desc    Submit test
// @route   POST /api/student/test/submit
// @access  Private (Student)
exports.submitTest = async (req, res) => {
    try {
        const { domainId, mcqAnswers, programmingAnswers } = req.body;

        // Get domain
        const domain = await Domain.findById(domainId);
        if (!domain) {
            return res.status(404).json({
                success: false,
                message: 'Domain not found'
            });
        }

        let totalScore = 0;
        const mcqResults = [];
        const programmingResults = [];

        // Evaluate MCQ answers
        for (const answer of mcqAnswers) {
            const question = domain.mcqQuestions.id(answer.questionId);
            if (question) {
                const isCorrect = question.correctAnswer === answer.selectedAnswer;
                if (isCorrect) totalScore += 1;

                mcqResults.push({
                    questionId: answer.questionId,
                    selectedAnswer: answer.selectedAnswer,
                    correctAnswer: question.correctAnswer,
                    isCorrect
                });
            }
        }

        // Evaluate programming answers
        for (const answer of programmingAnswers) {
            const question = domain.programmingQuestions.id(answer.questionId);
            if (question) {
                try {
                    // Run test cases
                    const testResults = await runTestCases(
                        answer.code,
                        answer.language,
                        question.testCases
                    );

                    const allTestsPassed = testResults.allPassed;
                    if (allTestsPassed) totalScore += 1;

                    programmingResults.push({
                        questionId: answer.questionId,
                        code: answer.code,
                        language: answer.language,
                        testResults: testResults.results,
                        allTestsPassed
                    });
                } catch (error) {
                    console.error('Code execution error for question:', answer.questionId, error);
                    programmingResults.push({
                        questionId: answer.questionId,
                        code: answer.code,
                        language: answer.language,
                        testResults: [],
                        allTestsPassed: false,
                        error: error.message
                    });
                }
            }
        }

        const totalQuestions = domain.mcqQuestions.length + domain.programmingQuestions.length;
        const passed = (totalScore / totalQuestions) >= 0.8; // 80% threshold

        // Create test result object
        const testResult = {
            domain: domain.name,
            domainId: domain._id,
            score: totalScore,
            totalQuestions,
            mcqAnswers: mcqResults,
            programmingAnswers: programmingResults,
            passed,
            dateCompleted: new Date()
        };

        // Add to user's test results
        const user = await User.findById(req.user.id);
        user.testResults.push(testResult);

        // Add domain to user's domains if passed and not already there
        if (passed && !user.domains.includes(domain.name)) {
            user.domains.push(domain.name);
        }

        // Generate certificate if passed
        let certificateInfo = null;
        if (passed) {
            try {
                const certificate = await generateCertificate({
                    studentName: user.name,
                    domain: domain.name,
                    score: totalScore,
                    totalQuestions,
                    dateCompleted: new Date()
                });

                certificateInfo = {
                    type: 'generated',
                    domain: domain.name,
                    fileUrl: certificate.filePath,
                    certificateId: certificate.certificateId,
                    dateIssued: new Date()
                };

                user.certificates.push(certificateInfo);
            } catch (certError) {
                console.error('Certificate generation error:', certError);
            }
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: passed ? 'Congratulations! You passed the test!' : 'Test submitted. Keep practicing!',
            result: {
                score: totalScore,
                totalQuestions,
                percentage: ((totalScore / totalQuestions) * 100).toFixed(2),
                passed,
                mcqResults,
                programmingResults,
                certificate: certificateInfo
            }
        });
    } catch (error) {
        console.error('Submit test error:', error);
        res.status(500).json({
            success: false,
            message: 'Error submitting test',
            error: error.message
        });
    }
};

// @desc    Get test results
// @route   GET /api/student/test/results
// @access  Private (Student)
exports.getTestResults = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        res.status(200).json({
            success: true,
            results: user.testResults
        });
    } catch (error) {
        console.error('Get results error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching test results',
            error: error.message
        });
    }
};

// @desc    Upload certificate
// @route   POST /api/student/certificates/upload
// @access  Private (Student)
exports.uploadCertificate = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        const { domain } = req.body;
        if (!domain) {
            return res.status(400).json({
                success: false,
                message: 'Domain is required'
            });
        }

        const user = await User.findById(req.user.id);

        const certificate = {
            type: 'uploaded',
            domain,
            fileUrl: req.file.filename,
            dateIssued: new Date()
        };

        user.certificates.push(certificate);
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Certificate uploaded successfully',
            certificate
        });
    } catch (error) {
        console.error('Upload certificate error:', error);
        res.status(500).json({
            success: false,
            message: 'Error uploading certificate',
            error: error.message
        });
    }
};

// @desc    Get my certificates
// @route   GET /api/student/certificates
// @access  Private (Student)
exports.getMyCertificates = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        res.status(200).json({
            success: true,
            certificates: user.certificates
        });
    } catch (error) {
        console.error('Get certificates error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching certificates',
            error: error.message
        });
    }
};

// @desc    Run code (for testing before submission)
// @route   POST /api/student/test/run-code
// @access  Private (Student)
exports.runCode = async (req, res) => {
    try {
        const { code, language, input, testCases } = req.body;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'Code is required'
            });
        }

        const { executeCode, runTestCases } = require('../utils/codeExecutor');

        let result;

        // If test cases are provided, run them all
        if (testCases && Array.isArray(testCases) && testCases.length > 0) {
            result = await runTestCases(code, language, testCases);
        } else {
            // Fallback for single input execution (legacy or manual input)
            const singleResult = await executeCode(code, language, input || '');
            result = {
                type: 'single',
                ...singleResult
            };
        }

        res.status(200).json({
            success: true,
            result
        });
    } catch (error) {
        console.error('Run code error:', error);
        res.status(500).json({
            success: false,
            message: 'Error executing code',
            error: error.message
        });
    }
};

// @desc    Download certificate
// @route   GET /api/student/certificates/download/:id
// @access  Private (Student)
exports.downloadCertificate = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const certificate = user.certificates.id(req.params.id);

        if (!certificate) {
            return res.status(404).json({
                success: false,
                message: 'Certificate not found'
            });
        }

        const uploadPath = certificate.type === 'generated'
            ? process.env.UPLOAD_PATH_CERTIFICATES
            : process.env.UPLOAD_PATH_USER_CERTIFICATES;

        const filePath = path.join(uploadPath, certificate.fileUrl);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'Certificate file not found'
            });
        }

        if (req.query.view === 'true') {
            res.setHeader('Content-Type', 'application/pdf'); // Assuming PDF, or detect from file ext
            res.setHeader('Content-Disposition', `inline; filename="${certificate.fileUrl}"`);
            res.sendFile(filePath);
        } else {
            res.download(filePath);
        }
    } catch (error) {
        console.error('Download certificate error:', error);
        res.status(500).json({
            success: false,
            message: 'Error downloading certificate',
            error: error.message
        });
    }
};
