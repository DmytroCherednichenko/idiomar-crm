import { Type } from 'class-transformer';
import { IsInt, IsString, Min, ValidateNested } from 'class-validator';
import { createValidationPipe, InputValidationException, toErrorDetails } from './validation.js';

class ItemDto {
  @IsInt()
  @Min(1)
  quantity: number;
}

class OrderDto {
  @IsString()
  title: string;

  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items: ItemDto[];
}

async function validate(body: unknown): Promise<unknown> {
  return createValidationPipe().transform(body, { type: 'body', metatype: OrderDto });
}

describe('createValidationPipe', () => {
  it('returns a DTO instance for a valid body', async () => {
    const result = await validate({ title: 'x', items: [{ quantity: 2 }] });
    expect(result).toBeInstanceOf(OrderDto);
  });

  it('reports every invalid field with its path', async () => {
    const error = await validate({ title: 5, items: [{ quantity: 1 }, { quantity: 0 }] }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(InputValidationException);
    expect((error as InputValidationException).details).toEqual([
      { field: 'title', issue: 'title must be a string' },
      { field: 'items[1].quantity', issue: 'quantity must not be less than 1' },
    ]);
  });

  it('rejects properties the DTO does not declare', async () => {
    const error = (await validate({ title: 'x', items: [], status: 'paid' }).catch(
      (caught: unknown) => caught,
    )) as InputValidationException;

    expect(error.details).toEqual([{ field: 'status', issue: 'property status should not exist' }]);
  });
});

describe('toErrorDetails', () => {
  it('joins nested object paths with dots', () => {
    expect(
      toErrorDetails([
        {
          property: 'address',
          children: [{ property: 'city', constraints: { isString: 'city must be a string' } }],
        },
      ]),
    ).toEqual([{ field: 'address.city', issue: 'city must be a string' }]);
  });
});
