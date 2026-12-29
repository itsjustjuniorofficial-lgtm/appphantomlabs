// How wide each letter is (space to ~, thousandths of the font size), so a heading can be
// sized to fit its column before it's drawn. Read from the font files in assets/fonts.
const DISPLAY = '240 240 258 601 516 579 828 168 267 267 408 454 234 356 231 325 622 344 510 516 509 499 512 432 525 511 233 246 423 481 423 363 752 658 615 676 704 614 554 703 731 321 330 656 583 871 734 734 568 734 614 551 665 665 658 945 715 612 587 306 325 306 364 396 194 391 467 406 472 423 263 403 453 229 218 457 223 652 462 476 472 467 315 344 268 443 446 619 460 452 388 305 208 305 444'.split(' ').map(Number);
const BLACK = '220 250 403 736 474 682 619 203 292 292 252 536 251 446 250 410 507 274 490 504 511 515 498 485 500 499 250 251 553 516 553 480 724 478 472 490 495 408 406 493 485 230 452 496 402 745 543 496 470 496 477 474 419 487 494 800 471 465 418 356 410 356 432 656 268 476 496 459 496 459 335 501 503 232 233 456 232 769 503 480 496 496 351 438 350 499 445 768 419 447 401 390 230 390 535'.split(' ').map(Number);

/** Width of some text at size 1. `spacing` is the letter spacing at size 1. */
export function widthOf(text: string, font: 'display' | 'black', spacing: number): number {
  const table = font === 'display' ? DISPLAY : BLACK;
  let w = 0;
  for (const ch of text) w += (table[ch.charCodeAt(0) - 32] ?? 640) / 1000 + spacing;
  return w;
}
