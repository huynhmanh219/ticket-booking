import { getQueueToken } from '@nestjs/bullmq';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EventStatus, OrderStatus } from '@prisma/client';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService (Unit Test)', () => {
  let service: OrdersService;

  
  const mockTx = {
    $queryRaw: vi.fn(),
    ticketTier: {
      update: vi.fn(),
    },
    order: {
      create: vi.fn(),
    },
  };


  const mockPrisma = {
    order: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
  };

  const mockRedis = {
    del: vi.fn(),
  };

  const mockOrdersQueue = {
    add: vi.fn(),
  };

  beforeEach(async () => {
    // Reset toàn bộ lịch sử gọi hàm giả trước mỗi test case
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
        { provide: getQueueToken('orders'), useValue: mockOrdersQueue },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  it('Nên trả về đơn hàng cũ ngay lập tức nếu trùng idempotencyKey', async () => {
    const existingOrder = { id: 'order-1', status: OrderStatus.PENDING };
    mockPrisma.order.findUnique.mockResolvedValue(existingOrder);

    const result = await service.createOrder('user-1', {
      items: [{ ticketTierId: 'tier-1', quantity: 2 }],
      idempotencyKey: 'key-123',
    });

    expect(result).toEqual(existingOrder);
    
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('Nên ném BadRequestException nếu số lượng vé còn lại không đủ', async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);
    const now = new Date();

   
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'tier-1',
        name: 'VIP',
        price: 1000000,
        available_quantity: 1,
        event_id: 'event-1',
        event_status: EventStatus.PUBLISHED,
        sale_start_at: new Date(now.getTime() - 60000),
        sale_end_at: new Date(now.getTime() + 60000),
      },
    ]);

    await expect(
      service.createOrder('user-1', {
        items: [{ ticketTierId: 'tier-1', quantity: 2 }], // Đòi mua 2 vé
      }),
    ).rejects.toThrow(BadRequestException);

   
    expect(mockTx.order.create).not.toHaveBeenCalled();
  });

  it('Nên tạo đơn hàng, trừ kho, xóa cache và đẩy Delayed Job thành công', async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);
    const now = new Date();

    mockTx.$queryRaw.mockResolvedValue([
      {
        id: 'tier-1',
        name: 'VIP',
        price: 500000,
        available_quantity: 10,
        event_id: 'event-1',
        event_status: EventStatus.PUBLISHED,
        sale_start_at: new Date(now.getTime() - 60000),
        sale_end_at: new Date(now.getTime() + 60000),
      },
    ]);

    const fakeCreatedOrder = { id: 'order-new', totalAmount: 1000000 };
    mockTx.order.create.mockResolvedValue(fakeCreatedOrder);

    const result = await service.createOrder('user-1', {
      items: [{ ticketTierId: 'tier-1', quantity: 2 }],
    });

    expect(result).toEqual(fakeCreatedOrder);
    expect(mockTx.ticketTier.update).toHaveBeenCalledWith({
      where: { id: 'tier-1' },
      data: { availableQuantity: { decrement: 2 } },
    });
    expect(mockRedis.del).toHaveBeenCalledWith('events:detail:event-1');
    expect(mockOrdersQueue.add).toHaveBeenCalledWith(
      'expire-order',
      { orderId: 'order-new' },
      expect.objectContaining({ jobId: 'expire-order-order-new' }),
    );
  });

  it('Nên ném ForbiddenException nếu user cố xem đơn hàng của người khác', async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      userId: 'owner-user',
    });

    await expect(service.findOne('order-1', 'hacker-user')).rejects.toThrow(
      ForbiddenException,
    );
  });
});