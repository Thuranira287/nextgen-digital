import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';

/**
 * Every unhandled error passes through here before reaching the client, on
 * both REST controllers and GraphQL resolvers. A GraphQL execution context
 * does not expose an HTTP req/res pair via switchToHttp(), so this checks
 * host.getType() and handles the two transports separately.
 *
 * Known HttpExceptions keep their status and message (thrown intentionally,
 * so already safe). Anything unexpected is logged in full server-side but
 * never leaks internal detail to the client on either path.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = isHttpException ? exception.getResponse() : 'Internal server error';
    const safeMessage = typeof message === 'string' ? message : (message as any).message ?? message;

    if (host.getType<'http' | 'graphql'>() === 'graphql') {
      if (!isHttpException) {
        this.logger.error('Unhandled exception in a GraphQL resolver', exception instanceof Error ? exception.stack : String(exception));
      }
      // Rethrow so Apollo formats a normal errors[] array; swap in the safe
      // generic message for unexpected errors so nothing internal leaks.
      throw isHttpException ? exception : new Error(safeMessage);
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (!isHttpException) {
      this.logger.error(`Unhandled exception on ${request.method} ${request.url}`, exception instanceof Error ? exception.stack : String(exception));
    }

    response.status(status).json({
      statusCode: status,
      path: request.url,
      timestamp: new Date().toISOString(),
      message: safeMessage,
    });
  }
}
