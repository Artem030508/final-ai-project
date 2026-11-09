import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { bookingRouter } from './routes/bookings.js';
import { serviceRouter } from './routes/services.js';
import { boxRouter } from './routes/boxes.js';
import { reportRouter } from './routes/reports.js';
import { userRouter } from './routes/users.js';

export const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/services', serviceRouter);
app.use('/api/boxes', boxRouter);
app.use('/api/reports', reportRouter);
app.use('/api/users', userRouter);

app.use(errorHandler);
