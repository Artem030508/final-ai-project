import { Router } from 'express';
import { asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';
import * as bookings from '../controllers/bookingController.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);
// Must be registered before '/:id' so 'status-history' is not parsed as an id.
bookingRouter.get('/status-history', authorize('admin'), asyncHandler(bookings.listStatusHistory));
bookingRouter.get('/', asyncHandler(bookings.listBookings));
bookingRouter.get('/:id', asyncHandler(bookings.getBooking));
bookingRouter.post('/', asyncHandler(bookings.createBooking));
bookingRouter.patch('/:id/status', asyncHandler(bookings.changeStatus));
