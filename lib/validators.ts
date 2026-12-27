import { emailSchema, nameSchema, phoneSchema } from '@/lib/validations';

export function isValidEmail(email: string): boolean {
    return emailSchema.safeParse(email).success;
}

export function isValidPhone(phone: string): boolean {
    return phoneSchema.safeParse(phone).success;
}

export function isValidName(name: string): boolean {
    return nameSchema.safeParse(name).success;
}

export function formatPhone(phone: string): string {
    const parsed = phoneSchema.safeParse(phone);
    return parsed.success ? parsed.data : phone.trim().replace(/[\s-]/g, '');
}
