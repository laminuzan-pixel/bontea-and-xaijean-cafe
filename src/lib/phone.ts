/** A Philippine mobile number the Rider can call or text: 09XX XXX XXXX or +63 9XX XXX XXXX, ignoring spaces, dashes, dots and brackets. */
export const isPhMobile = (s: string) => /^(\+?63|0)9\d{9}$/.test(s.replace(/[\s\-().]/g, ""));
