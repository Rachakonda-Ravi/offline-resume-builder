# Offline Resume Builder

Build a résumé with a live A4 preview using local certificate files or manual entry. The app runs from disk in Chrome or Edge. It does not require an account, a local web server, or internet access.

## Open the app

1. Download or clone this repository. If you downloaded the ZIP, extract it.
2. Open `index.html` in Chrome or Edge. Keep the bundled files beside it.
3. Choose a certificate folder or enter your details. Select a template, then drag the section handles or use the arrow buttons to change their order.
4. Select **Save project** for an editable JSON file. Open it again with **Load project**. Select **Export PDF**, then choose **Save as PDF** in the browser dialog. Keep the paper size at A4, scale at 100%, and browser headers and footers off.

## Certificate import

Use the folder picker to grant the browser access to a local folder. It reads text-based PDFs, plain text, and PNG, JPEG, WebP, or BMP images. Scanned PDFs and images use bundled English OCR. For the most reliable import, use documents with labeled lines such as `Name: Alex Example`, `Qualification: Diploma in Design`, and `Preferred contact: Email alex@example.com`. Common English certificate award phrases are also supported.

The app fills fields when it finds a single recipient, a qualification, and unambiguous contact information. It flags missing fields or unreadable files for manual entry. Confirm the result before sending a résumé, especially when it comes from a scan. Import folders should contain one person's documents.

## Privacy and file format

Certificate files, extracted details, and résumé data are processed locally. The app sends no form data to a server. A saved project contains the résumé fields, section order, and template as editable JSON. It does not include the original certificates. PDF export prints actual text so it remains selectable.

## License

The original application source is MIT-licensed. See [LICENSE](LICENSE). The PDF and OCR bundles have separate upstream notices in [vendor](vendor/).
