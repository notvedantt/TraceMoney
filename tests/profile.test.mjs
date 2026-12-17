import test from 'node:test'
import assert from 'node:assert/strict'
import { parseProfile } from '../lib/profile.ts'

function profile(name, phone) {
  const form = new FormData()
  form.set('full_name', name)
  form.set('phone', phone)
  form.set('id', 'different-user')
  form.set('email', 'other@example.test')
  return parseProfile(form)
}

test('profile updates whitelist contact fields and support clearing the phone', () => {
  assert.deepEqual(profile('  आशा   राव ', '+91 98765-43210'), {
    data: { full_name: 'आशा राव', phone: '+919876543210' }
  })
  assert.equal(profile('Asha', '  ').data.phone, null)
})

test('invalid names and phone numbers are rejected', () => {
  for (const name of [' ', 'a'.repeat(81), 'a\nb']) assert.ok(profile(name, '').error)
  for (const phone of ['abc', '+', '12345', '1'.repeat(16)]) assert.ok(profile('Asha', phone).error)
})
