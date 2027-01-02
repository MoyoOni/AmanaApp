import { ValidationPipe } from '@nestjs/common';

import { ListOrdersDto } from './list-query.dto';

describe('ListOrdersDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });
  const read = (query: Record<string, string>) => pipe.transform(query, { type: 'query', metatype: ListOrdersDto });

  it('should start at the first page of 20', async () => {
    await expect(read({})).resolves.toMatchObject({ page: 1, limit: 20 });
  });

  it('should read numbers and switches from text', async () => {
    await expect(read({ page: '3', limit: '50', unread: 'true' })).resolves.toMatchObject({ page: 3, limit: 50, unread: true });
    await expect(read({ unread: 'false' })).resolves.toMatchObject({ unread: false });
  });

  it.each<Record<string, string>>([{ page: '0' }, { page: 'x' }, { limit: '101' }, { status: 'NOPE' }])('should refuse %j', async (query) => {
    await expect(read(query)).rejects.toThrow();
  });
});
