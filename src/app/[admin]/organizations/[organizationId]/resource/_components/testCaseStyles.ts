/**
 * Shared Tailwind classes for the coding-question test case screens, so they
 * all look like the agreed design (frontend.html). Colours come from the theme
 * (light and dark mode), not from fixed values.
 */

/** A section card: "Inputs and output", "Saved test cases", "Examples", the add page. */
export const TEST_CARD_CLASS = 'rounded-2xl bg-muted-light p-5 sm:p-6'

/** Header row of a card: title and subtitle on the left, an optional button on the right. */
export const TEST_CARD_HEAD_CLASS =
    'mb-4 flex flex-wrap items-start justify-between gap-4'

/** Title of a card. */
export const TEST_CARD_TITLE_CLASS = 'text-[17px] font-bold text-foreground'

/** The short line under a card title. */
export const TEST_CARD_SUB_CLASS = 'mt-0.5 text-[13px] text-muted-foreground'

/** The Details / Test Cases switch at the top of the coding question dialog. */
export const TEST_TABS_LIST_CLASS =
    'grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-card p-[5px]'

/** One tab of that switch: green when chosen. */
export const TEST_TABS_TRIGGER_CLASS =
    'h-[42px] rounded-[9px] bg-transparent font-semibold text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground'

/** The big heading at the top of the Test Cases tab. */
export const TEST_SECTION_TITLE_CLASS =
    'text-[22px] font-bold tracking-tight text-foreground'

/** A field label in a card (13px, semi-bold). */
export const TEST_FIELD_LABEL_CLASS =
    'flex min-h-[30px] items-center justify-between text-[13px] font-semibold text-foreground'

/** A locked value shown like a disabled select (the saved inputs and output). */
export const TEST_LOCKED_VALUE_CLASS =
    'flex h-11 items-center rounded-[10px] bg-muted px-3.5 text-sm text-muted-foreground'

/** The yellow box saying the setup is locked, with an optional button on the right. */
export const TEST_LOCK_BOX_CLASS =
    'flex flex-wrap items-center gap-2.5 rounded-[10px] bg-warning-light px-3.5 py-2.5 text-[13px] text-warning-foreground'

/** The green banner for an open test session (with a pulsing dot). */
export const TEST_SESSION_BANNER_CLASS =
    'flex flex-wrap items-center gap-2.5 rounded-[10px] bg-primary-light px-3.5 py-2.5 text-[13px] font-medium text-primary dark:text-foreground'

/** A light red banner for an error. */
export const TEST_ERROR_BANNER_CLASS =
    'rounded-[10px] bg-destructive-light px-3.5 py-2.5 text-sm text-destructive'

/** A small rounded tag in a mono font, e.g. "Input 1: int". */
export const TEST_PILL_CLASS =
    'inline-flex items-center rounded-full bg-primary-light px-2.5 py-0.5 font-mono text-xs text-primary dark:text-foreground'

/** A file name in a dialog, e.g. "03.in". */
export const TEST_CODE_CLASS =
    'rounded-md bg-primary-light px-1.5 py-px font-mono text-xs text-primary dark:text-foreground'

/** The yellow note under a long value ("Long value (… characters)…"). */
export const TEST_NOTE_CLASS =
    'inline-block rounded-md bg-warning-light px-2 py-0.5 text-xs text-warning-foreground'

/** A grey "Size: 12 KB" chip. */
export const TEST_SIZE_CHIP_CLASS =
    'inline-flex w-fit items-center rounded-full bg-background px-2.5 py-0.5 text-xs text-muted-foreground'

/** A read-only preview box for a saved value (mono, 13px). */
export const TEST_PREVIEW_BOX_CLASS =
    'max-h-28 min-h-[56px] overflow-y-auto whitespace-pre-wrap break-all rounded-[10px] border border-border bg-background px-3 py-2.5 font-mono text-[13px] leading-normal text-foreground'
