import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { UserRole } from '@prisma/client';

import { AdminController } from '../../admin/admin.controller';
import { SourcingController } from '../../admin/sourcing.controller';
import { BundlesController } from '../../bundles/bundles.controller';
import { DisputesController } from '../../disputes/disputes.controller';
import { FilesController } from '../../files/files.controller';
import { FinanceController } from '../../finance/finance.controller';
import { LogisticsController } from '../../logistics/logistics.controller';
import { MessagesController } from '../../orders/messages.controller';
import { OrdersController } from '../../orders/orders.controller';
import { UsersController } from '../../users/users.controller';
import { ApplicationController } from '../../vendors/application.controller';
import { VendorsController } from '../../vendors/vendors.controller';
import { VettingController } from '../../vendors/vetting.controller';
import { ROLES_KEY } from '../decorators/roles.decorator';

// Published as an ES module, which Jest cannot load here
jest.mock('otplib', () => ({}));

type Controller = abstract new (...args: never[]) => object;

function changesOf(controller: Controller) {
  const prototype = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler = prototype[name];
    if (typeof handler !== 'function') return [];
    const method: RequestMethod | undefined = Reflect.getMetadata(METHOD_METADATA, handler);
    if (method === undefined || method === RequestMethod.GET) return [];
    const roles: UserRole[] = Reflect.getMetadata(ROLES_KEY, handler) ?? Reflect.getMetadata(ROLES_KEY, controller) ?? [];
    return [{ route: `${RequestMethod[method]} ${Reflect.getMetadata(PATH_METADATA, handler)}`, roles }];
  });
}

// Finance moves the money. Admin does everything that leads up to it. Each can look at the other's pages.
describe('who may change what', () => {
  it.each([
    AdminController, SourcingController, BundlesController, DisputesController, FilesController, LogisticsController, MessagesController,
    OrdersController, UsersController, ApplicationController, VendorsController, VettingController,
  ])('should let Finance change nothing in %p', (controller) => {
    const changes = changesOf(controller);
    expect(changes.length).toBeGreaterThan(0);
    for (const { roles } of changes) {
      // No roles at all would let everyone in
      expect(roles.length).toBeGreaterThan(0);
      expect(roles).not.toContain(UserRole.FINANCE);
    }
  });

  it('should let only Finance change anything about money', () => {
    const changes = changesOf(FinanceController);
    expect(changes.length).toBeGreaterThan(0);
    for (const { roles } of changes) expect(roles).toEqual([UserRole.FINANCE]);
  });
});
