// Generate user initials from name
export const getUserInitials = (name: string | undefined): string => {
    if (!name) return 'JD' // fallback

    const words = name.trim().split(' ')
    if (words.length >= 2) {
        // First and last name initials
        return (
            words[0].charAt(0) + words[words.length - 1].charAt(0)
        ).toUpperCase()
    } else if (words.length === 1) {
        // Just first name, take first two characters or duplicate first character
        return words[0].length >= 2
            ? (words[0].charAt(0) + words[0].charAt(1)).toUpperCase()
            : (words[0].charAt(0) + words[0].charAt(0)).toUpperCase()
    }
    return 'JD' // fallback
}

// Show a size in bytes in a readable way, e.g. 512 B, 4.2 KB, 1.35 MB
export const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
