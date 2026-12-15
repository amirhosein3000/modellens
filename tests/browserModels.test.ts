import test from 'node:test'
import assert from 'node:assert/strict'
import { classify, normalize, training, localVersion } from '../src/browserModels.ts'

test('browser model data and normalization match the local baseline contract', () => {
  assert.equal(localVersion, '1.0.0')
  assert.equal(training.length, 19)
  assert.equal(normalize('يَكـی  TEST'), 'یکی test')
})

test('word and character baselines classify English and Persian examples', () => {
  for (const model of ['local-word', 'local-char']) {
    assert.equal(classify(model, 'Where is my package? The delivery is late'), 'shipping')
    assert.equal(classify(model, 'لطفا مبلغ خرید را به حسابم برگردانید'), 'refund')
    assert.equal(classify(model, 'درخواست API خطا می‌دهد و اجرا نمی‌شود'), 'technical')
    assert.equal(classify(model, 'چطور اطلاعات کارت پرداخت را تغییر دهم؟'), 'billing')
  }
  assert.throws(() => classify('unknown', 'test'), /unknown local model/)
})
