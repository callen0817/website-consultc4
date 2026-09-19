# Confirm legal and document settings

## Scope
- Set the legal entity name to **Creative Coordinated Construction Consulting LLC** wherever legal documents and settings use it.
- Store the supplied General Terms and Conditions verbatim as the active, locked, versioned legal template.
- Add independent proposal and invoice number sequences beginning at **001**, while keeping numbers editable before issue.
- Confirm pricing rules: customer modeling at **$50/hour**, outsourced internal cost at **$20/hour**, and typical BIM from usable scan data at **$1/sq ft**.
- Keep estimate ranges unchanged and leave tax and payment instructions blank.

## Implementation
- Add a database migration that updates authoritative settings and legal-template content without rewriting prior migration history.
- Add safe database-generated numbering for proposals and invoices, scoped as separate sequences and protected for authorized internal users.
- Update proposal and invoice previews to use the confirmed legal identity and show the initial numbering format without presenting the demo as issued paperwork.
- Remove “pending confirmation” messages that these answers resolve; retain clear demo labels and blank payment/tax states.

## Verification
- Check database permissions and row-level access for all changed records/functions.
- Verify the app builds and both document previews render the confirmed identity, numbering, and exact legal terms correctly.
