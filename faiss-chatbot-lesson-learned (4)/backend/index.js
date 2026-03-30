const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

const app = express();
const port = 5000;

app.use(cors());
app.use(express.json());

// Create uploads directory
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Create faiss_data directory
const faissDataDir = path.join(__dirname, 'faiss_data');
if (!fs.existsSync(faissDataDir)) {
    fs.mkdirSync(faissDataDir, { recursive: true });
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});
const upload = multer({ storage: storage });

// In-memory storage for lessons
let lessons = [];
let nextId = 1;

// Load lessons from file if exists
const lessonsFile = path.join(faissDataDir, 'lessons.json');
if (fs.existsSync(lessonsFile)) {
    const data = fs.readFileSync(lessonsFile, 'utf8');
    lessons = JSON.parse(data);
    nextId = lessons.length > 0 ? Math.max(...lessons.map(l => l.id)) + 1 : 1;
}

// Save lessons to file
function saveLessons() {
    fs.writeFileSync(lessonsFile, JSON.stringify(lessons, null, 2));
}

// Function to run Python FAISS commands
function runFaissCommand(command, args) {
    return new Promise((resolve, reject) => {
        const pythonProcess = spawn('python', [path.join(__dirname, 'faiss_service.py'), command, ...args]);
        
        let stdout = '';
        let stderr = '';
        
        pythonProcess.stdout.on('data', (data) => {
            stdout += data.toString();
        });
        
        pythonProcess.stderr.on('data', (data) => {
            stderr += data.toString();
        });
        
        pythonProcess.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(`Python process exited with code ${code}: ${stderr}`));
            } else {
                try {
                    resolve(JSON.parse(stdout));
                } catch (e) {
                    resolve(stdout);
                }
            }
        });
    });
}

// API Routes

// Upload Excel file
app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);

        const newLessons = data.map(row => ({
            id: nextId++,
            projectName: row['project Name'] || row['Project Name'] || row['projectName'] || 'Unknown',
            discipline: row['disciplin'] || row['Discipline'] || row['discipline'] || 'General',
            description: row['description'] || row['Description'] || '',
            llType: row['LL type'] || row['llType'] || row['Type'] || 'General',
            prescreening: row['prescreening'] || row['Prescreening'] || 'No',
            criticalRating: row['critical rating'] || row['criticalRating'] || row['Critical Rating'] || 'Medium',
            rootCause: row['root cause'] || row['rootCause'] || row['Root Cause'] || '',
            correctiveAction: row['corrective action'] || row['correctiveAction'] || row['Corrective Action'] || '',
            status: row['status'] || row['Status'] || 'Open',
            plannedDate: row['planned date'] || row['plannedDate'] || row['Planned Date'] || '',
            actualDate: row['actual date'] || row['actualDate'] || row['Actual Date'] || '',
            notes: row['notes'] || row['Notes'] || '',
            createdAt: new Date().toISOString()
        }));

        lessons = [...lessons, ...newLessons];
        saveLessons();

        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        // Update FAISS index
        await runFaissCommand('build_index', [lessonsFile]);

        res.json({ 
            message: `Successfully imported ${newLessons.length} lessons`,
            lessons: newLessons
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add manual lesson
app.post('/api/lessons', async (req, res) => {
    try {
        const lesson = {
            id: nextId++,
            ...req.body,
            createdAt: new Date().toISOString()
        };

        lessons.push(lesson);
        saveLessons();

        // Update FAISS index
        await runFaissCommand('build_index', [lessonsFile]);

        res.json(lesson);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all lessons
app.get('/api/lessons', (req, res) => {
    res.json(lessons);
});

// Delete lesson
app.delete('/api/lessons/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        lessons = lessons.filter(l => l.id !== id);
        saveLessons();

        // Update FAISS index
        await runFaissCommand('build_index', [lessonsFile]);

        res.json({ message: 'Lesson deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Search lessons using FAISS
app.post('/api/search', async (req, res) => {
    try {
        const { query, topK = 5 } = req.body;
        
        if (!query) {
            return res.status(400).json({ error: 'Query is required' });
        }

        const result = await runFaissCommand('search', [query, topK.toString(), lessonsFile]);
        
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export lessons to Excel
app.get('/api/export', (req, res) => {
    try {
        const { ids } = req.query;
        let exportLessons = lessons;

        if (ids) {
            const idArray = ids.split(',').map(id => parseInt(id));
            exportLessons = lessons.filter(l => idArray.includes(l.id));
        }

        const exportData = exportLessons.map(lesson => ({
            'Project Name': lesson.projectName,
            'Discipline': lesson.discipline,
            'Description': lesson.description,
            'LL Type': lesson.llType,
            'Prescreening': lesson.prescreening,
            'Critical Rating': lesson.criticalRating,
            'Root Cause': lesson.rootCause,
            'Corrective Action': lesson.correctiveAction,
            'Status': lesson.status,
            'Planned Date': lesson.plannedDate,
            'Actual Date': lesson.actualDate,
            'Notes': lesson.notes
        }));

        const workbook = xlsx.utils.book_new();
        const sheet = xlsx.utils.json_to_sheet(exportData);
        xlsx.utils.book_append_sheet(workbook, sheet, 'Lessons Learned');

        const filename = `lessons_learned_${Date.now()}.xlsx`;
        const filePath = path.join(uploadsDir, filename);
        xlsx.writeFile(workbook, filePath);

        res.download(filePath, filename, (err) => {
            if (err) {
                res.status(500).json({ error: err.message });
            }
            // Clean up file after download
            fs.unlinkSync(filePath);
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Initialize FAISS index on startup
async function initFaiss() {
    try {
        await runFaissCommand('build_index', [lessonsFile]);
        console.log('FAISS index initialized');
    } catch (error) {
        console.log('Warning: FAISS initialization failed - make sure Python and FAISS are installed');
        console.log(error.message);
    }
}

initFaiss();

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log('Make sure Python, FAISS, and sentence-transformers are installed:');
    console.log('pip install faiss-cpu sentence-transformers numpy');
});
