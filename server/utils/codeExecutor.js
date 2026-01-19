const axios = require('axios');

// Language ID mapping for JDoodle API
const languageIds = {
    javascript: { language: 'nodejs', versionIndex: '4' },  // Node.js 18.15.0
    python: { language: 'python3', versionIndex: '4' },      // Python 3.9.1
    java: { language: 'java', versionIndex: '4' },           // JDK 17.0.1
    cpp: { language: 'cpp17', versionIndex: '1' },           // GCC 11.1.0
    c: { language: 'c', versionIndex: '5' },                 // GCC 11.1.0
    csharp: { language: 'csharp', versionIndex: '4' }        // Mono 6.12.0
};

/**
 * Execute code using JDoodle API
 * @param {string} code - Source code to execute
 * @param {string} language - Programming language
 * @param {string} input - Standard input for the program
 * @returns {Promise<object>} Execution result
 */
// Piston API configuration
const pistonRuntimes = {
    javascript: { language: 'javascript', version: '18.15.0' },
    python: { language: 'python', version: '3.10.0' },
    java: { language: 'java', version: '15.0.2' },
    cpp: { language: 'c++', version: '10.2.0' },
    c: { language: 'c', version: '10.2.0' },
    csharp: { language: 'csharp', version: '6.12.0' }
};

/**
 * Execute code using Piston API (Fallback)
 */
const executeWithPiston = async (code, language, input) => {
    try {
        const langConfig = pistonRuntimes[language.toLowerCase()];
        if (!langConfig) throw new Error(`Unsupported language: ${language}`);

        const response = await axios.post('https://emkc.org/api/v2/piston/execute', {
            language: langConfig.language,
            version: langConfig.version,
            files: [{ content: code }],
            stdin: input || ''
        });

        const { run } = response.data;

        return {
            stdout: run.stdout || '',
            stderr: run.stderr || '',
            status: run.signal ? 'Error' : (run.code === 0 ? 'Accepted' : 'Error'),
            time: 'N/A', // Piston doesn't always return reliable time in same format
            memory: 'N/A',
            compile_output: run.output // Fallback
        };
    } catch (error) {
        console.error('Piston execution failed:', error.message);
        throw new Error('All execution services failed. Please check your code or try again later.');
    }
};

exports.executeCode = async (code, language, input = '') => {
    // Try JDoodle first
    try {
        // Validation for JDoodle
        if (!process.env.JDOODLE_CLIENT_ID || !process.env.JDOODLE_CLIENT_SECRET) {
            console.warn('JDoodle credentials missing, switching to fallback.');
            throw new Error('JDoodle Missing');
        }

        const langConfig = languageIds[language.toLowerCase()];
        if (!langConfig) throw new Error(`Unsupported language: ${language}`);

        const response = await axios.post(
            'https://api.jdoodle.com/v1/execute',
            {
                clientId: process.env.JDOODLE_CLIENT_ID,
                clientSecret: process.env.JDOODLE_CLIENT_SECRET,
                script: code,
                language: langConfig.language,
                versionIndex: langConfig.versionIndex,
                stdin: input
            },
            { headers: { 'Content-Type': 'application/json' } }
        );

        const result = response.data;
        if (result.error || result.statusCode === 403) {
            throw new Error(result.error || 'JDoodle API Error');
        }

        return {
            stdout: result.output || '',
            stderr: '',
            status: result.statusCode === 200 ? 'Accepted' : 'Error',
            time: result.cpuTime,
            memory: result.memory,
            compile_output: ''
        };
    } catch (error) {
        console.warn(`Primary execution (JDoodle) failed: ${error.message}. Attempting fallback (Piston)...`);

        // If JDoodle fails (403, 429, invalid creds), try Piston
        return await executeWithPiston(code, language, input);
    }
};

/**
 * Run test cases for programming question
 * @param {string} code - Source code
 * @param {string} language - Programming language
 * @param {Array} testCases - Array of test cases with input and expectedOutput
 * @returns {Promise<object>} Test results
 */
exports.runTestCases = async (code, language, testCases) => {
    try {
        const results = [];
        let passedCount = 0;

        for (const testCase of testCases) {
            try {
                const execution = await exports.executeCode(code, language, testCase.input);

                const actualOutput = execution.stdout.replace(/\r\n/g, '\n').trim();
                const expectedOutput = testCase.expectedOutput.replace(/\r\n/g, '\n').trim();
                const passed = actualOutput === expectedOutput && execution.status === 'Accepted';

                if (passed) passedCount++;

                results.push({
                    input: testCase.input,
                    expectedOutput: expectedOutput,
                    actualOutput: actualOutput,
                    passed: passed,
                    status: execution.status,
                    error: execution.stderr || execution.compile_output || null
                });
            } catch (error) {
                results.push({
                    input: testCase.input,
                    expectedOutput: testCase.expectedOutput,
                    actualOutput: '',
                    passed: false,
                    status: 'Error',
                    error: error.message
                });
            }
        }

        return {
            results,
            passedCount,
            totalCount: testCases.length,
            allPassed: passedCount === testCases.length
        };
    } catch (error) {
        console.error('Test cases execution error:', error);
        throw error;
    }
};
