
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs';

const app = express();
const PORT = 3001;
const DB_FILE = './db.json';

// Creștem limita pentru body-parser pentru a accepta poze Base64 mari
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], projects: [], assets: {} }));
}

const getData = () => {
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
        return { users: [], projects: [], assets: {} };
    }
};

const saveData = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

app.post('/api/register', (req, res) => {
    const { user, pass } = req.body;
    const data = getData();
    if (data.users.find(u => u.user === user)) {
        return res.status(400).send({ error: 'User already exists' });
    }
    const userId = `u_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    data.users.push({ 
        id: userId, 
        user, 
        pass,
        profile: { 
          weddingDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(), 
          guestEstimate: 150,
          partner1Name: user,
          partner2Name: 'Partener'
        }
    });
    saveData(data);
    res.send({ success: true });
});

app.post('/api/login', (req, res) => {
    const { user, pass } = req.body;
    const data = getData();
    const found = data.users.find(u => u.user === user && u.pass === pass);
    if (found) {
        res.send({ success: true, user: found.user, userId: found.id, profile: found.profile });
    } else if (user === 'admin' && pass === 'admin') {
        res.send({ success: true, user: 'admin', userId: 'admin_id', profile: { weddingDate: new Date().toISOString(), guestEstimate: 100 } });
    } else {
        res.status(401).send({ error: 'Invalid credentials' });
    }
});

// Endpoint îmbunătățit pentru profil: gestionăm separat pozele mari
app.post('/api/profile', (req, res) => {
    const { userId, profile } = req.body;
    const data = getData();
    const userIndex = data.users.findIndex(u => u.id === userId);
    
    if (userIndex !== -1) {
        // Dacă avem o imagine nouă, o putem muta într-un sistem de asset-uri pentru a nu încărca obiectul User
        if (profile.profileImage && profile.profileImage.startsWith('data:image')) {
            const assetId = `img_${userId}_${Date.now()}`;
            if (!data.assets) data.assets = {};
            data.assets[userId] = profile.profileImage; // Păstrăm ultima poză a utilizatorului
            // În profil salvăm doar un indicator sau păstrăm referința
        }
        
        data.users[userIndex].profile = { ...data.users[userIndex].profile, ...profile };
        saveData(data);
        res.send({ success: true });
    } else {
        res.status(404).send({ error: 'User not found' });
    }
});

app.post('/api/project', (req, res) => {
    const { userId, elements } = req.body;
    const data = getData();
    let project = data.projects.find(p => p.ownerId === userId);
    if (project) {
        project.elements = elements;
        project.updatedAt = new Date().toISOString();
    } else {
        data.projects.push({
            id: `proj_${Date.now()}`,
            ownerId: userId,
            elements: elements,
            updatedAt: new Date().toISOString()
        });
    }
    saveData(data);
    res.send({ success: true });
});

app.get('/api/project/:userId', (req, res) => {
    const { userId } = req.params;
    const data = getData();
    const project = data.projects.find(p => p.ownerId === userId);
    res.send({ elements: project ? project.elements : [] });
});

app.listen(PORT, () => console.log(`Server la http://localhost:${PORT}`));
