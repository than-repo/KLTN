import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingService } from 'src/features/skill/services/embedding.service';

const endpoint = 'https://example.invalid/embed';
const batchEndpoint = endpoint + '/batch';
const items = [
  { id: 'a', text: 'algebra' },
  { id: 'b', text: 'geometry' },
];
const first = { id: 'a', dimensions: 2, embedding: [1, 0] };
const second = { id: 'b', dimensions: 2, embedding: [0, 1] };

describe('EmbeddingService', () => {
  const service = new EmbeddingService(
    new ConfigService({
      PYTHON_EMBEDDING_URL: endpoint,
      PYTHON_BATCH_EMBEDDING_URL: batchEndpoint,
      AI_SERVICE_API_KEY: 'test-key',
    }),
  );
  let request: jest.SpiedFunction<typeof fetch>;
  beforeEach(() => {
    request = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected request'));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends trimmed text with service authorization and returns the vector', async () => {
    request.mockResolvedValue(
      Response.json({ dimensions: 2, embedding: [0.6, 0.8] }),
    );
    await expect(service.generateEmbedding('  algebra  ')).resolves.toEqual([
      0.6, 0.8,
    ]);
    expect(request).toHaveBeenCalledWith(
      endpoint,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-key',
        },
        body: JSON.stringify({ text: 'algebra' }),
      }),
    );
  });

  it('does not call the provider for blank text or empty batches', async () => {
    await expect(service.generateEmbedding(' ')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.generateEmbeddings([])).resolves.toEqual([]);
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    { id: ' ', text: 'other' },
    { id: 'b', text: ' ' },
    { id: ' a ', text: 'other' },
  ])(
    'rejects blank or duplicate normalized fields in %p before fetching',
    async (item) => {
      await expect(
        service.generateEmbeddings([items[0], item]),
      ).rejects.toThrow(BadRequestException);
      expect(request).not.toHaveBeenCalled();
    },
  );

  it.each([
    { dimensions: 2, embedding: [1] },
    { dimensions: 1, embedding: ['1'] },
    { dimensions: 0, embedding: [] },
    {},
  ])('rejects malformed provider vectors %p', async (payload) => {
    request.mockResolvedValue(Response.json(payload));
    await expect(service.generateEmbedding('math')).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('maps a provider HTTP error to a gateway error', async () => {
    request.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(service.generateEmbedding('math')).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('distinguishes request timeouts from other provider failures', async () => {
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    request.mockRejectedValue(new Error('Timed out'));
    await expect(service.generateEmbedding('math')).rejects.toThrow(
      GatewayTimeoutException,
    );
    await expect(service.generateEmbeddings(items)).rejects.toThrow(
      GatewayTimeoutException,
    );
  });

  it.each([
    { reason: 'missing result', results: [first] },
    { reason: 'duplicate ID', results: [first, first] },
    { reason: 'unknown ID', results: [first, { ...second, id: 'c' }] },
    {
      reason: 'inconsistent dimensions',
      results: [first, { ...second, dimensions: 1, embedding: [1] }],
    },
  ])('rejects a batch with $reason', async ({ results }) => {
    request.mockResolvedValue(Response.json({ items: results }));
    await expect(service.generateEmbeddings(items)).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('normalizes and splits 33 items into batches of 32 and 1 without losing results', async () => {
    const inputs = Array.from({ length: 33 }, (_, index) => ({
      id: String(index),
      text: 'skill ' + index,
    }));
    const results = inputs.map(({ id }) => ({ ...first, id }));
    request
      .mockResolvedValueOnce(Response.json({ items: results.slice(0, 32) }))
      .mockResolvedValueOnce(Response.json({ items: results.slice(32) }));
    const padded = inputs.map(({ id, text }) => ({
      id: ' ' + id,
      text: text + ' ',
    }));
    await expect(service.generateEmbeddings(padded)).resolves.toEqual(results);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenNthCalledWith(
      1,
      batchEndpoint,
      expect.objectContaining({
        body: JSON.stringify({ items: inputs.slice(0, 32) }),
      }),
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      batchEndpoint,
      expect.objectContaining({
        body: JSON.stringify({ items: inputs.slice(32) }),
      }),
    );
  });
});
