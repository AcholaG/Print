/** A problem the person can fix (shown as a form error or an API 4xx). `fields` names the inputs at fault. */
export class UserError extends Error {
  constructor(message: string, public fields?: Record<string, string>, public status = 422) { super(message); }
}
