import { Block } from "../orca";

export function isBlockEmpty(block: Block) {
  return (
    !block.content?.length &&
    !block.children?.length &&
    !block.properties?.find((p) => p.name === "_tags")?.value?.length &&
    !block.backRefs?.length &&
    block.properties.find((p) => p.name === "_repr")?.value?.type !== "mirror"
  )
}
