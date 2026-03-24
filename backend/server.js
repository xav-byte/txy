const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Resend } = require('resend');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// Ensure directories exist
const assetsDir = path.join(__dirname, '../public/assets/3d');
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// Routes

// Get list of 3D models for the background
app.get('/api/models', (req, res) => {
  fs.readdir(assetsDir, (err, files) => {
    if (err) {
      console.error('Error reading dir:', err);
      return res.status(500).json({ error: 'Failed to read directory' });
    }
    // Filter for common 3D formats
    const models = files.filter(f => f.endsWith('.glb') || f.endsWith('.gltf'));
    res.json({ models });
  });
});

// Handle quote submission
app.post('/api/quote', upload.single('file'), async (req, res) => {
  try {
    const { email, process: printProcess, color, finish, fileLink } = req.body;
    const file = req.file;

    if (!file && !fileLink) {
      return res.status(400).json({ error: 'File or File Link is required' });
    }

    console.log('Received Quote Request:');
    console.log(`Email: ${email}`);
    console.log(`Process: ${printProcess}`);
    console.log(`Color: ${color}`);
    console.log(`Finish: ${finish}`);
    if (fileLink) console.log(`File Link: ${fileLink}`);
    if (file) console.log(`File saved at: ${file.path}`);

    // Initialize Resend
    const resend = new Resend(process.env.RESEND_API_KEY);

    // Prepare attachments array for optional physical files
    let emailAttachments = [];
    if (file) {
      const fileBuffer = fs.readFileSync(file.path);
      emailAttachments.push({
        filename: file.originalname,
        content: fileBuffer,
      });
    }

    // Send email using Resend API (HTTP Port 443 - never blocked!)
    const { data, error } = await resend.emails.send({
      from: 'Quotes <quotes@trinityxy.com>', // Using your newly verified domain!
      to: 'inbox@trinityxy.com', // Replace with your Resend account email if using sandbox
      subject: `New 3D Printing Quote Request from ${email}`,
      text: `
        You have received a new quote request!
        
        Customer Email: ${email}
        Process: ${printProcess}
        Color: ${color}
        Finish: ${finish}

        External Link: ${fileLink || 'None provided'}
        
        ${file ? 'The 3D model file is attached to this email.' : 'No physical file was uploaded.'}
      `,
      attachments: emailAttachments
    });

    if (error) {
      console.error("Resend API Error:", error);
      throw new Error(error.message);
    }
    
    console.log("Email sent successfully via Resend API!", data);

    res.json({ success: true, message: 'Quote submitted successfully!' });
  } catch (err) {
    console.error('Error handling quote:', err);
    res.status(500).json({ error: 'Failed to process quote' });
  }
});

// Handle contact submission
app.post('/api/contact', upload.single('file'), async (req, res) => {
  try {
    const { name, email, message } = req.body;
    const file = req.file;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required' });
    }

    console.log(`Received Contact from ${name} (${email})`);

    const resend = new Resend(process.env.RESEND_API_KEY);
    
    let emailAttachments = [];
    if (file) {
      const fileBuffer = fs.readFileSync(file.path);
      emailAttachments.push({
        filename: file.originalname,
        content: fileBuffer,
      });
    }

    const { data, error } = await resend.emails.send({
      from: 'Contact <quotes@trinityxy.com>',
      to: 'inbox@trinityxy.com',
      subject: `New Contact Message from ${name}`,
      text: `
        You have received a new contact message!
        
        Name: ${name}
        Email: ${email}
        
        Message:
        ${message}
        
        ${file ? '\nAn attachment was included with this message.' : ''}
      `,
      attachments: emailAttachments
    });

    if (error) {
      console.error("Resend API Error (Contact):", error);
      throw new Error(error.message);
    }
    
    res.json({ success: true, message: 'Message sent successfully!' });
  } catch (err) {
    console.error('Error handling contact:', err);
    res.status(500).json({ error: err.message || 'Failed to process message' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
