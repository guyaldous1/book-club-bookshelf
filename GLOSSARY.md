# Book Club Bookshelf

A record of every book the club has read, who chose it, and what the club is reading now.

## Language

### People

**Club**:
The group of people who meet to discuss a shared book.
_Avoid_: Group, book group

**Chosen One**:
Anyone who has ever been in the **Club**. A Chosen One stays a Chosen One forever and may have made zero or more **Picks**.
_Avoid_: Member, picker, reader, boy (books.yaml still calls the list `members:`; that's the data key, not the word the site uses)

### Books

**Pick**:
A book a **Chosen One** chose for the whole **Club** to read. A book can be a Pick only once; the Club never re-reads.
_Avoid_: Selection, choice, entry

**Book number**:
A **Pick**'s position in the order the **Club** read them, starting at #1 for the first book ever read.
_Avoid_: Index, id, rank

**Goodreads rating**:
The average score Goodreads readers give a book, recorded when the book was enriched. It is the wider world's opinion, not the **Club**'s.
_Avoid_: Rating (alone), score, our rating

**Current book**:
The **Pick** the **Club** is reading now. There is at most one, and it counts as a **Pick** everywhere from the moment it is chosen.
_Avoid_: Now reading, active book, latest

### Presentation

**Shelf**:
Every **Pick** shown together in one continuous run of covers, in **Book number** order (newest first) unless sorted otherwise.
_Avoid_: Gallery, grid, list, library

**Chosen One filter**:
Narrowing the **Shelf** to the **Picks** of one **Chosen One**.
_Avoid_: View, mode, by-member

**Band**:
A named range a **Pick** falls into, used to filter the **Shelf**: a Length (Short, Medium, Long), a **Goodreads rating** band, or an Era. A **Pick** is in exactly one Band of each kind.
_Avoid_: Bucket, tier, range

**Hero**:
The prominent display of the **Current book** above the **Shelf**. It is absent when there is no **Current book**.
_Avoid_: Banner, feature, spotlight

**Superlative**:
A fun record that the club's history produces, such as the longest **Pick** or the **Chosen One** who has picked the most.
_Avoid_: Award, stat, achievement
