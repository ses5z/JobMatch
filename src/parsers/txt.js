/** Plain text files. */
export async function parseTxt(file) {
  return (await file.text()).replace(/\r\n?/g, '\n');
}
