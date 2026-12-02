import { Server as SocketServer } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import type { AppConfig } from '../config/env.js';
import { User } from '../models/User.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';

export function createSocketServer(server: HttpServer, config: AppConfig) {
  const io = new SocketServer(server, { cors: { origin: config.CORS_ORIGINS, credentials: true } });
  io.use(async (socket, next) => {
    try {
      const raw = socket.handshake.auth?.token;
      if (typeof raw !== 'string') throw new Error('Missing token');
      const decoded = jwt.verify(raw, config.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
      if (typeof decoded === 'string' || typeof decoded.sub !== 'string') throw new Error('Bad token');
      const user = await User.findById(decoded.sub);
      if (!user?.active || user.tokenVersion !== decoded.tokenVersion || user.role !== decoded.role) throw new Error('Inactive account');
      if (user.role !== 'patient') {
        const clinic = user.clinicId && await Clinic.findById(user.clinicId);
        if (!clinic?.active || String(user.clinicId) !== decoded.clinicId) throw new Error('Invalid clinic');
      }
      socket.data.userId = String(user._id);
      socket.data.role = user.role;
      socket.data.clinicId = user.clinicId ? String(user.clinicId) : undefined;
      socket.data.doctorId = user.doctorId ? String(user.doctorId) : undefined;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });
  io.on('connection', socket => {
    void (async () => {
      try {
        socket.join(`user:${socket.data.userId}`);
        if (socket.data.role === 'doctor' && socket.data.doctorId) socket.join(`doctor:${socket.data.doctorId}:queue`);
        if (['receptionist', 'clinic_admin'].includes(socket.data.role) && socket.data.clinicId) {
          socket.join(`clinic:${socket.data.clinicId}:reception`);
          const doctors = await Doctor.find({ clinicId: socket.data.clinicId, active: true }).select('_id');
          for (const doctor of doctors) socket.join(`doctor:${doctor._id}:queue`);
        }
      } catch { socket.disconnect(true); }
    })();
  });
  return io;
}
