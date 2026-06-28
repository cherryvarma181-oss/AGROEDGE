/**
 * Bank KYC Service
 * Uses the Razorpay open-source IFSC API (completely free, no key needed):
 *   https://ifsc.razorpay.com/{IFSC_CODE}
 *
 * This API is backed by RBI data and returns:
 *  - BANK, BRANCH, ADDRESS, CITY, STATE, CONTACT, RTGS, IMPS, UPI, etc.
 */

const IFSC_API_BASE = 'https://ifsc.razorpay.com';

/**
 * Look up a single IFSC code and get full bank branch details.
 * @param {string} ifscCode - e.g. "SBIN0001234"
 * @returns {Promise<object>} Bank info object
 */
export async function lookupIFSC(ifscCode) {
    const cleaned = ifscCode.trim().toUpperCase();
    if (!cleaned || cleaned.length < 4) throw new Error('IFSC too short');

    const res = await fetch(`${IFSC_API_BASE}/${cleaned}`);
    if (res.status === 404) throw new Error('IFSC code not found. Please check and try again.');
    if (!res.ok) throw new Error('Bank lookup service is temporarily unavailable.');

    const data = await res.json();
    return {
        ifsc: data.IFSC,
        bank: data.BANK,
        branch: data.BRANCH,
        address: data.ADDRESS,
        city: data.CITY,
        district: data.DISTRICT,
        state: data.STATE,
        contact: data.CONTACT,
        rtgs: data.RTGS,
        neft: data.NEFT,
        imps: data.IMPS,
        upi: data.UPI,
        swift: data.SWIFT,
        micr: data.MICR,
    };
}

/**
 * Search for IFSC codes by bank name prefix using the public Razorpay subcode API.
 * Returns an array of matching IFSC results.
 * Note: This queries by bank+city. We use a curated static list of popular bank codes
 * to power a searchable dropdown.
 *
 * IFSC format: AAAA0NNNNNN
 *   First 4 chars = Bank code (alpha)
 *   5th char = always '0'
 *   Last 6 chars = branch code (numeric)
 */
export const POPULAR_BANKS = [
    { code: 'SBIN', name: 'State Bank of India', shortName: 'SBI' },
    { code: 'HDFC', name: 'HDFC Bank', shortName: 'HDFC' },
    { code: 'ICIC', name: 'ICICI Bank', shortName: 'ICICI' },
    { code: 'PUNB', name: 'Punjab National Bank', shortName: 'PNB' },
    { code: 'CNRB', name: 'Canara Bank', shortName: 'Canara' },
    { code: 'UBIN', name: 'Union Bank of India', shortName: 'Union' },
    { code: 'BKID', name: 'Bank of India', shortName: 'BOI' },
    { code: 'BARB', name: 'Bank of Baroda', shortName: 'BOB' },
    { code: 'IOBA', name: 'Indian Overseas Bank', shortName: 'IOB' },
    { code: 'ANDB', name: 'Andhra Bank', shortName: 'Andhra' },
    { code: 'KVBL', name: 'Karur Vysya Bank', shortName: 'KVB' },
    { code: 'FDRL', name: 'Federal Bank', shortName: 'Federal' },
    { code: 'KKBK', name: 'Kotak Mahindra Bank', shortName: 'Kotak' },
    { code: 'YESB', name: 'Yes Bank', shortName: 'Yes' },
    { code: 'IDBI', name: 'IDBI Bank', shortName: 'IDBI' },
    { code: 'INDB', name: 'IndusInd Bank', shortName: 'IndusInd' },
    { code: 'AXIS', name: 'Axis Bank', shortName: 'Axis' },
    { code: 'CITI', name: 'Citibank', shortName: 'Citi' },
    { code: 'HSBC', name: 'HSBC Bank', shortName: 'HSBC' },
    { code: 'SCBL', name: 'Standard Chartered Bank', shortName: 'SCB' },
    { code: 'RATN', name: 'RBL Bank', shortName: 'RBL' },
    { code: 'UTIB', name: 'Axis Bank (formerly UTI)', shortName: 'Axis UTI' },
    { code: 'VIJB', name: 'Vijaya Bank', shortName: 'Vijaya' },
    { code: 'CORP', name: 'Corporation Bank', shortName: 'Corp' },
    { code: 'ALLA', name: 'Allahabad Bank', shortName: 'Allahabad' },
    { code: 'MAHB', name: 'Bank of Maharashtra', shortName: 'MH Bank' },
    { code: 'SIBL', name: 'South Indian Bank', shortName: 'SIB' },
    { code: 'CSBK', name: 'Catholic Syrian Bank', shortName: 'CSB' },
    { code: 'DLXB', name: 'Dhanlaxmi Bank', shortName: 'Dhanlaxmi' },
    { code: 'JAKA', name: 'Jammu & Kashmir Bank', shortName: 'J&K Bank' },
    { code: 'NKGSB', name: 'NKGSB Cooperative Bank', shortName: 'NKGSB' },
    { code: 'APGB', name: 'Andhra Pragathi Grameena Bank', shortName: 'APGB' },
    { code: 'IBKL', name: 'IDFC First Bank', shortName: 'IDFC' },
    { code: 'PAYTM', name: 'Paytm Payments Bank', shortName: 'Paytm' },
    { code: 'AIRP', name: 'Airtel Payments Bank', shortName: 'Airtel' },
    { code: 'FINO', name: 'Fino Payments Bank', shortName: 'Fino' },
    { code: 'IPOS', name: 'India Post Payments Bank', shortName: 'IPPB' },
];

/**
 * Validate IFSC code format via regex only (no API call).
 * Format: 4 uppercase letters + '0' + 6 alphanumeric chars
 */
export function validateIFSCFormat(ifsc) {
    return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim().toUpperCase());
}

/**
 * Validate account number format.
 * Most Indian bank account numbers are 9-18 digits.
 */
export function validateAccountNumber(accountNo) {
    const cleaned = accountNo.trim().replace(/\s/g, '');
    return /^\d{9,18}$/.test(cleaned);
}

/**
 * Get the bank code (first 4 chars) from an IFSC code
 * and find matching bank name from the popular list.
 */
export function getBankFromIFSC(ifsc) {
    if (!ifsc || ifsc.length < 4) return null;
    const code = ifsc.substring(0, 4).toUpperCase();
    return POPULAR_BANKS.find(b => b.code === code) || null;
}
