import { registerDecorator, ValidationOptions } from 'class-validator';

// Nhận cả số (16) lẫn chuỗi số ("16") - vì form-data luôn gửi chuỗi,
// giống isFloat() của express-validator ở backend cũ.
export function IsNumeric(
  options?: { min?: number; int?: boolean },
  validationOptions?: ValidationOptions,
) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'isNumeric',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (
            value === '' ||
            value === null ||
            value === undefined ||
            typeof value === 'boolean'
          ) {
            return false;
          }
          const n = Number(value);
          if (!Number.isFinite(n)) return false;
          if (options?.int && !Number.isInteger(n)) return false;
          if (options?.min !== undefined && n < options.min) return false;
          return true;
        },
        defaultMessage: () =>
          `${propertyName} phải là số${options?.min !== undefined ? ` >= ${options.min}` : ''}`,
      },
    });
  };
}
