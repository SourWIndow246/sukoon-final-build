import { countedReply } from '../../supabase/functions/_shared/usage';

describe('countedReply', () => {
  it('gives the reply and keeps it counted when the model answers', async () => {
    const refund = jest.fn(async () => undefined);
    await expect(countedReply(async () => true, async () => 'turn', refund)).resolves.toEqual({ kind: 'ok', value: 'turn' });
    expect(refund).not.toHaveBeenCalled();
  });

  it('gives the try back when the model could not answer', async () => {
    const refund = jest.fn(async () => undefined);
    await expect(countedReply(async () => true, async () => null, refund)).resolves.toEqual({ kind: 'unavailable' });
    expect(refund).toHaveBeenCalledTimes(1);
  });

  it('gives the try back when asking the model failed outright', async () => {
    const refund = jest.fn(async () => undefined);
    const work = async (): Promise<string | null> => {
      throw new Error('boom');
    };
    await expect(countedReply(async () => true, work, refund)).resolves.toEqual({ kind: 'unavailable' });
    expect(refund).toHaveBeenCalledTimes(1);
  });

  it('asks nothing and gives nothing back at the daily limit', async () => {
    const work = jest.fn(async () => 'turn');
    const refund = jest.fn(async () => undefined);
    await expect(countedReply(async () => false, work, refund)).resolves.toEqual({ kind: 'limit' });
    expect(work).not.toHaveBeenCalled();
    expect(refund).not.toHaveBeenCalled();
  });

  it('asks nothing when the count could not be reached', async () => {
    const work = jest.fn(async () => 'turn');
    const refund = jest.fn(async () => undefined);
    await expect(countedReply(async () => null, work, refund)).resolves.toEqual({ kind: 'unavailable' });
    expect(work).not.toHaveBeenCalled();
    expect(refund).not.toHaveBeenCalled();
  });

  it('still answers "unavailable" when giving the try back fails too', async () => {
    const refund = jest.fn(async () => {
      throw new Error('refund down');
    });
    await expect(countedReply(async () => true, async () => null, refund)).resolves.toEqual({ kind: 'unavailable' });
  });
});
