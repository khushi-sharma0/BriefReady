export interface PaginatableBlock {
  index: number;
  heightMm: number;
  marginBottomMm: number;
  keepWithNext?: boolean;
}

/**
 * Packs blocks into A4 pages without cutting any block in half
 * and without leaving a keepWithNext heading orphaned at the bottom of a page.
 */
export function paginateBlocks(
  blocks: PaginatableBlock[],
  pageContentHeightMm: number
): number[][] {
  const pages: number[][] = [];
  let currentPage: number[] = [];
  let usedMm = 0;

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const nextBlock = blocks[i + 1];
    const blockSpanMm = block.heightMm;
    const minRequiredMm =
      block.keepWithNext && nextBlock
        ? block.heightMm + block.marginBottomMm + nextBlock.heightMm
        : blockSpanMm;

    if (currentPage.length > 0 && usedMm + minRequiredMm > pageContentHeightMm) {
      pages.push(currentPage);
      currentPage = [];
      usedMm = 0;
    }

    currentPage.push(block.index);
    usedMm += block.heightMm + block.marginBottomMm;
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}
