import type { ExecutionContext } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { lastValueFrom, of } from 'rxjs';

import { hideContacts, HideContactsInterceptor } from './hide-contacts.interceptor';

const HIDDEN = '[contact hidden by Amana]';

describe('hideContacts', () => {
  it.each(['08031234567', '0803 123 4567', '0803-123-4567', '+2348031234567', '+234 (0) 803 123 4567', '234 903 123 4567', 'ada.obi+work@mail.com.ng'])(
    'should hide %s',
    (contact) => {
      expect(hideContacts(`Call ${contact}, please`)).toBe(`Call ${HIDDEN}, please`);
    },
  );

  it.each(['200 bags of 50kg cement at 9,500 each', 'Budget 1500000 to 2500000', 'Model JBL-90870 1200W', '15/01/2027, 08:00 - 17:00', 'Serial 1080312345678', '3 @ 2.5mm'])(
    'should leave "%s" as it is',
    (text) => {
      expect(hideContacts(text)).toBe(text);
    },
  );
});

describe('HideContactsInterceptor', () => {
  const text = 'Call 08031234567';
  const createdAt = new Date();
  const order = {
    createdAt,
    request: { description: text, deliveryAddress: text, number: 1001 },
    quote: { buyerNotes: text, vendor: null, lineItems: [{ description: text, notes: null, quantity: 2 }] },
  };
  const see = (role?: UserRole) => {
    const context = { switchToHttp: () => ({ getRequest: () => ({ user: role && { id: 'u', role } }) }) } as unknown as ExecutionContext;
    return lastValueFrom(new HideContactsInterceptor().intercept(context, { handle: () => of({ data: [order] }) }));
  };

  it('should hide what the buyer wrote from the vendor, but not the vendor’s own text', async () => {
    expect(await see(UserRole.VENDOR)).toEqual({
      data: [{ ...order, request: { description: `Call ${HIDDEN}`, deliveryAddress: `Call ${HIDDEN}`, number: 1001 } }],
    });
  });

  it('should hide what the vendor wrote from the buyer, but not the buyer’s own text', async () => {
    expect(await see(UserRole.BUYER)).toEqual({
      data: [{ ...order, quote: { buyerNotes: `Call ${HIDDEN}`, vendor: null, lineItems: [{ description: `Call ${HIDDEN}`, notes: null, quantity: 2 }] } }],
    });
  });

  it.each([UserRole.ADMIN, UserRole.FINANCE, undefined])('should change nothing for %s', async (role) => {
    expect(await see(role)).toEqual({ data: [order] });
  });
});
