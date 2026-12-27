import { Router } from 'express';
import * as ctrl from '../controllers/documentController.js';
import { authenticate, authorize, requireStartup } from '../middleware/auth.js';
import { uploadDocumentMiddleware } from '../middleware/upload.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, requireStartup, authorize('STARTUP_ADMIN', 'SUPPORT_AGENT'));

router.get('/', asyncHandler(ctrl.listDocuments));
router.post('/', authorize('STARTUP_ADMIN'), uploadDocumentMiddleware.single('file'), asyncHandler(ctrl.uploadDocument));
router.post('/upload', authorize('STARTUP_ADMIN'), uploadDocumentMiddleware.single('file'), asyncHandler(ctrl.uploadDocument));
router.get('/:id', asyncHandler(ctrl.getDocumentById));
router.get('/:id/download', asyncHandler(ctrl.downloadDocument));
router.put('/:id', authorize('STARTUP_ADMIN'), uploadDocumentMiddleware.single('file'), asyncHandler(ctrl.replaceDocument));
router.post('/:id/reprocess', authorize('STARTUP_ADMIN'), asyncHandler(ctrl.reprocessDocument));
router.delete('/:id', authorize('STARTUP_ADMIN'), asyncHandler(ctrl.deleteDocument));

export default router;
