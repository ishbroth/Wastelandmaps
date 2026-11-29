// What went wrong when the image model refused a request, so a function can tell a traveller the real reason: the model's balance is empty or its quota is spent (a service problem, nothing
// the traveller can fix by trying again), as opposed to one picture that simply did not come out.

export class ImageModelError extends Error {
  constructor(public status: number, public detail: string) { super(`image model said ${status}`); }
  /** The model's prepaid balance is empty, or its quota is used up. */
  get outOfCredits(): boolean { return this.status === 402 || (this.status === 429 && /RESOURCE_EXHAUSTED|quota|billing|credits/i.test(this.detail)) || /prepayment credits are depleted|billing/i.test(this.detail); }
}

/** The error for a failed model call (reads the model's own explanation from the response). */
export async function imageModelError(res: Response): Promise<ImageModelError> {
  const detail = await res.text().catch(() => '');
  return new ImageModelError(res.status, detail.slice(0, 400));
}

/** True when this error means the image model has no credits (so the caller answers 'unavailable' and logs a clear line for the alert). */
export function isOutOfCredits(e: unknown): boolean {
  const out = e instanceof ImageModelError && e.outOfCredits;
  if (out) console.error('ALERT: the image model is out of credits (top up the Gemini prepay balance)');
  return out;
}
