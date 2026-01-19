const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

/**
 * Generate certificate PDF
 * @param {object} certificateData - Data for certificate generation
 * @returns {Promise<string>} File path of generated certificate
 */
exports.generateCertificate = async (certificateData) => {
    const { studentName, domain, score, totalQuestions, dateCompleted } = certificateData;

    try {
        // Generate unique certificate ID
        const certificateId = uuidv4();
        const fileName = `certificate_${certificateId}.pdf`;
        const uploadPath = process.env.UPLOAD_PATH_CERTIFICATES || 'uploads/certificates';

        // Ensure directory exists
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }

        const filePath = path.join(uploadPath, fileName);

        // Create PDF document
        const doc = new PDFDocument({
            size: 'A4',
            layout: 'landscape',
            margins: { top: 50, bottom: 50, left: 72, right: 72 }
        });

        // Pipe to file
        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);

        // Add border
        doc.rect(20, 20, doc.page.width - 40, doc.page.height - 40)
            .lineWidth(3)
            .strokeColor('#4F46E5')
            .stroke();

        doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60)
            .lineWidth(1)
            .strokeColor('#818CF8')
            .stroke();

        // Add title
        doc.fontSize(48)
            .fillColor('#1E293B')
            .font('Helvetica-Bold')
            .text('Certificate of Achievement', 0, 100, { align: 'center' });

        // Add decorative line
        doc.moveTo(200, 170)
            .lineTo(doc.page.width - 200, 170)
            .strokeColor('#4F46E5')
            .lineWidth(2)
            .stroke();

        // Add "This is to certify that"
        doc.fontSize(16)
            .fillColor('#64748B')
            .font('Helvetica')
            .text('This is to certify that', 0, 200, { align: 'center' });

        // Add student name
        doc.fontSize(32)
            .fillColor('#0F172A')
            .font('Helvetica-Bold')
            .text(studentName, 0, 240, { align: 'center' });

        // Add achievement text
        doc.fontSize(16)
            .fillColor('#64748B')
            .font('Helvetica')
            .text('has successfully completed the skill assessment for', 0, 290, { align: 'center' });

        // Add domain name
        doc.fontSize(28)
            .fillColor('#4F46E5')
            .font('Helvetica-Bold')
            .text(domain, 0, 330, { align: 'center' });

        // Add score
        const percentage = ((score / totalQuestions) * 100).toFixed(1);
        doc.fontSize(18)
            .fillColor('#0F172A')
            .font('Helvetica')
            .text(`with a score of ${score}/${totalQuestions} (${percentage}%)`, 0, 380, { align: 'center' });

        // Add date
        const formattedDate = new Date(dateCompleted).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        doc.fontSize(14)
            .fillColor('#64748B')
            .text(`Date: ${formattedDate}`, 0, 430, { align: 'center' });

        // Add certificate ID
        doc.fontSize(10)
            .fillColor('#94A3B8')
            .font('Helvetica')
            .text(`Certificate ID: ${certificateId}`, 0, 480, { align: 'center' });

        // Add signature line
        doc.moveTo(150, 520)
            .lineTo(350, 520)
            .strokeColor('#CBD5E1')
            .lineWidth(1)
            .stroke();

        doc.fontSize(12)
            .fillColor('#64748B')
            .text('Authorized Signature', 150, 530, { width: 200, align: 'center' });

        // Finalize PDF
        doc.end();

        // Wait for stream to finish
        await new Promise((resolve, reject) => {
            stream.on('finish', resolve);
            stream.on('error', reject);
        });

        return {
            filePath: fileName,
            certificateId: certificateId,
            fullPath: filePath
        };
    } catch (error) {
        console.error('Certificate generation error:', error);
        throw new Error('Failed to generate certificate: ' + error.message);
    }
};
