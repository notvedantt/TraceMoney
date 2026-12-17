const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 })
const fractional = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export function money(paise: number) {
  return (paise % 100 ? fractional : rupees).format(paise / 100)
}
