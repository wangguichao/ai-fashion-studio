import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleProxy } from '../functions/api/proxy'
import { generateCharacterImage } from '../src/services/aiGenerator'
import { mergeStoredConfig } from '../src/store/studioConfig'
import type { CompatibleImageProvider, RecipeState } from '../src/types/gallery'

const emptyRecipe: RecipeState = { portrait: null, costume: null, pose: null }
const localImage = 'data:image/png;base64,iVBORw0KGgo='

function configuration(provider: CompatibleImageProvider, model = 'gpt-image-2', customModel = '') {
  const providers = { hkImage: { apiKey: 'fake-hk-key' }, cheapImage: { apiKey: 'fake-cheap-key' } }
  return mergeStoredConfig({ activeProvider: provider, providers: {
    ...providers,
    [provider]: { ...providers[provider], model, customModel },
  } })
}

test('HK and Cheap generate against distinct endpoints with the supplied JSON contracts', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async (_target: RequestInfo | URL, _init?: RequestInit) =>
    Response.json({ data: [{ url: 'https://example.com/result.png' }] }))
  for (const provider of ['hkImage', 'cheapImage'] as const) {
    const useHk = provider === 'hkImage'
    const expectedModel = useHk ? 'gpt-image-2.5' : 'router-image-example'
    const config = useHk ? configuration(provider, expectedModel) : configuration(provider, 'custom', ' router-image-example ')
    assert.equal(configuration(provider).providers[provider].model, 'gpt-image-2')
    assert.equal(config.useProxy, true)
    const sourceRecipe = useHk ? emptyRecipe : { ...emptyRecipe, extraImages: [{ id: '1', name: 'unused', url: localImage }] }
    const result = await generateCharacterImage({ config, recipe: sourceRecipe, prompt: 'sample prompt' })
    const last = fetchMock.mock.calls.at(-1)
    assert.ok(last)
    const [address, init] = last.arguments
    const headers = new Headers(init?.headers)
    assert.equal(address, '/api/proxy')
    assert.equal(headers.get('authorization'), useHk ? 'Bearer fake-hk-key' : 'Bearer fake-cheap-key')
    assert.equal(headers.get('x-target-url'), useHk
      ? 'https://api.openai-hk.com/v1/images/generations'
      : 'https://router.yy2img.ai/v1/images/generations')
    assert.deepEqual(JSON.parse(String(init?.body)), {
      model: expectedModel, prompt: 'sample prompt', n: 1, size: '1024x1024',
      ...(useHk ? { quality: 'low' } : { response_format: 'url' }),
    })
    assert.deepEqual(result, { imageUrl: 'https://example.com/result.png', modelUsed: expectedModel, providerUsed: provider })
  }
  assert.equal(fetchMock.mock.callCount(), 2)
})

test('HK sends uploaded references as multipart image edits and reads base64 responses', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async (_target: RequestInfo | URL, _init?: RequestInit) =>
    Response.json({ data: [{ b64_json: 'iVBORw0KGgo=' }] }))
  const config = configuration('hkImage', 'gpt-image-1.5')
  const recipe = { ...emptyRecipe, extraImages: [{ id: '1', name: 'example', url: localImage }] }
  const result = await generateCharacterImage({ config, recipe, prompt: 'keep the garment color' })
  const last = fetchMock.mock.calls.at(-1)
  assert.ok(last)
  const [address, init] = last.arguments
  assert.equal(address, '/api/proxy')
  assert.equal(new Headers(init?.headers).get('x-target-url'), 'https://api.openai-hk.com/v1/images/edits')
  assert.ok(init?.body instanceof FormData)
  const form = init.body
  assert.equal(form.get('model'), 'gpt-image-1.5')
  assert.equal(form.get('quality'), 'low')
  assert.equal(form.get('prompt'), 'keep the garment color')
  assert.ok(form.get('image') instanceof Blob)
  assert.equal(result.imageUrl, localImage)
})

test('invalid submissions and unused paths do not call the providers', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => Response.json({}))
  const config = configuration('cheapImage')
  await assert.rejects(generateCharacterImage({ config, recipe: emptyRecipe, prompt: '  ' }), /请输入生图提示词/)
  await assert.rejects(generateCharacterImage({ config: configuration('cheapImage', 'custom'), recipe: emptyRecipe, prompt: 'prompt' }), /请选择或填写有效的模型名称/)
  const blocked = await handleProxy({
    request: new Request('https://studio.example/api/proxy', {
      method: 'POST', headers: { 'x-target-url': 'https://router.yy2img.ai/v1/images/edits' },
    }),
  })
  assert.equal(blocked.status, 403)
  assert.equal(fetchMock.mock.callCount(), 0)
})
