import { ValidationPipe } from '@nestjs/common';

/** Global pipe: rejects unknown fields and invalid bodies with 400. */
export const validationPipe = () => new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
