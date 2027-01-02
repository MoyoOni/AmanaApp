---
name: Amana
description: Plain printed markings, like those on a sack of cement
colors:
  primary: "#0D5140"
  primary-dark: "#093C2F"
  accent: "#FFB81C"
  signal: "#B93118"
  surface: "#E4EBE6"
  surface-alt: "#D6E4DC"
  text: "#14231C"
  text-muted: "#44564D"
typography:
  display: "Barlow Condensed, 700 and 800"
  body: "Barlow, 400 to 700"
rounded: "4px"
---

# Amana design

Chosen by the founder on 2 January 2027 ("Printed sack"). The values live in `src/app/globals.css`.

## Idea
A large printed mark says what each project needs. The words beside it say the same thing in full, so nobody has to rely on colour.

## Colour
- **Green** fills the page header, the sidebar, normal buttons and finished stages.
- **Yellow** is for the one leading action on a page (Create Request, Pay) and the current sidebar item. It also marks warnings.
- **Brick red** means "this needs you", or a removal or an error. Never decoration.
- **Pale green-grey** is the page. White blocks sit on it with no shadows or outlines.

## Lettering
Barlow Condensed for headings, prices and marks. Barlow for everything else. Only marks and the Amana name are in capitals.

## Parts
| Part | File | Use |
|---|---|---|
| Buyer page frame | `components/layout/buyer-page.tsx` | Every buyer page |
| Vendor and staff heading | `components/layout/header.tsx` | Vendor pages and the staff home. Other staff pages copy its style |
| Project row and stage mark | `components/projects/` | Lists of requests and orders |
| "Needs you" card | `components/projects/needs-you-card.tsx` | Work only this person can do |
| Stage track | `components/projects/stage-track.tsx` | Sent, Quoted, Paid, Delivered |
| Link button | `components/ui/link-button.tsx` | Links that look like buttons |

## Rules
- Lead each home page with what needs the person, not with totals.
- One yellow button per page.
- No emoji, shadows, gradients or coloured strips down the side of a card.
- Staff lists stay as tables. Buyers and vendors get rows.
- Do not show invented customers, numbers or reviews.
