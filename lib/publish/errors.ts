export class PublishError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class RetryablePublishError extends PublishError {}
export class PermanentPublishError extends PublishError {}
export class UnknownPublishError extends PublishError {}
export class AuthExpiredPublishError extends PublishError {}
