import './loadEnv.js';
import express from 'express';
import cors from 'cors';
import runRouter from './routes/run.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use('/api', runRouter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`PromptDiff API running on http://localhost:${PORT}`);
});
