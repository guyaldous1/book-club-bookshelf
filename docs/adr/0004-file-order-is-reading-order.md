# Reading order comes from file position, not dates

`books.yaml` lists Picks oldest first, and a book's position in the file is its Book number. There is no read date, because the club's history doesn't include reliable dates. This means reordering the file renumbers books, and grouping by year isn't possible yet. If dates are recovered later, a `read: YYYY-MM` field can be added. File order should still decide ties within the same month.
