import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { SignupDto } from './signup.dto';

const signup = (phone: unknown) =>
  plainToInstance(SignupDto, { name: 'Ada', email: 'ada@example.ng', password: 'password123', phone });

describe('SignupDto phone', () => {
  it.each(['+234 801 234 5678', '0801 234 5678', '08012345678', '234-801-234-5678', '+234 (0) 801 234 5678'])(
    'should accept %s and save it one way',
    (phone) => {
      const dto = signup(phone);

      expect(validateSync(dto)).toEqual([]);
      expect(dto.phone).toBe('+2348012345678');
    },
  );

  it.each(['12345', '+44 7911 123456', '0801 234 567', '0801 234 56789', '', null])('should refuse %s', (phone) => {
    expect(validateSync(signup(phone))).toHaveLength(1);
  });
});
