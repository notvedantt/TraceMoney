export function parseProfile(form: FormData) {
  const name = form.get('full_name')
  const phone = form.get('phone')
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
      /[\u0000-\u001f\u007f]/.test(name)) {
    return { error: 'Enter a name between 1 and 80 characters.' }
  }
  if (typeof phone !== 'string' || (phone.trim() && !/^\+?[0-9](?:[ -]?[0-9]){6,14}$/.test(phone.trim()))) {
    return { error: 'Enter 7 to 15 digits, optionally starting with +, or leave the phone blank.' }
  }
  return { data: { full_name: name.trim().replace(/\s+/g, ' '), phone: phone.trim().replace(/[ -]/g, '') || null } }
}
