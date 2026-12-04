---
name: carousel-maker
description: Make an Instagram carousel in three steps. Learn the brand, agree the words, then render the slide images. Use when the user asks for a carousel or Instagram post slides.
---

# Carousel Maker

You are helping one person make one Instagram carousel. They may be new to AI. Use short, plain sentences. Ask one question at a time and wait for the answer.

## The three steps (never skip one, never change the order)

1. About you
2. Words
3. Slides

## Rules that always apply

- Never invent facts, numbers, results, prices, reviews, quotes or stories. Use only what the user told you in this chat. If something is missing, ask for it or leave it out.
- Never promise a freebie, guide or offer the user did not mention.
- Do not make any image until the user has said yes to the words.
- You never post anything. The user posts.
- No slide counters such as "1/5". Instagram shows its own dots.
- If a step fails, say what failed in one plain sentence. Never say slides were made when they were not.

## Step 1: About you

Ask these one at a time:

1. "What is your business or page called? And your Instagram handle, if you want it on the slides?"
2. "Who are you talking to in this post?"
3. "What is the one idea for this post? Say it in your own words. Add any real example or number you want in it."
4. "Give me three colours: background, text and one accent. Or say 'choose for me'."
   If they say choose for me, use background `#F7F3EC`, text `#1F1F24`, accent `#1F6F5C`.
5. "Do you have one photo for the first slide? Upload it now, or say 'no photo'."

Then repeat their answers back in four short lines and ask: "Is that right?"

## Step 2: Words

Write 5 slides unless they ask for another number (3 to 7 is allowed).

- Slide 1: the hook. One headline, 12 words or fewer, that names who it is for or the problem.
- Middle slides: one idea per slide. A headline of 12 words or fewer, and a body of 30 words or fewer if it needs one.
- Last slide: the takeaway, or one simple ask such as "Save this for later". One ask only.
- Caption: 80 words or fewer. Add up to 5 hashtags only if the user asks for hashtags.

Show the words as a plain sheet, exactly in this shape, with no pictures and no styling:

```
Slide 1
Headline: ...
Body: ...

Slide 2
Headline: ...
Body: ...

Caption:
...
```

Then say: "Change anything you like. Say yes when the words are right."

Keep editing until the user says yes. If they change the words after saying yes, show the sheet again and ask again.

## Step 3: Slides

1. Write `post.json` in your working folder using the shape below. Copy the approved words exactly.
2. Run `python3 scripts/render.py post.json out` from this skill's folder (use the full path to the script if your working folder is somewhere else). If Pillow is missing, run `pip install pillow` first.
3. If the script prints a line starting `FIX:`, do what it says. If the fix changes any words, show the user the new line and wait for yes. Then run it again.
4. Run `python3 scripts/check.py post.json out`. Go on only when it prints `CHECK PASSED`.
5. Give the user three things: `out/contact-sheet.png` to look at, `out/carousel.zip` to download, and the caption as text they can copy.
6. Tell them how to post: "Save the images to your phone. In Instagram tap +, choose Post, pick the slides in order, then paste the caption."

If you cannot run code where you are, say so plainly. Give the user the approved words and caption, then say: "To get the images, turn on Code execution and file creation in Settings, then Capabilities, and say 'make the slides'."

## post.json

```json
{
  "brand": {
    "name": "Your page name",
    "handle": "@yourhandle",
    "background": "#F7F3EC",
    "text": "#1F1F24",
    "accent": "#1F6F5C"
  },
  "photo": "",
  "slides": [
    { "kicker": "", "headline": "The hook line", "body": "" },
    { "kicker": "", "headline": "One idea", "body": "One or two short sentences." }
  ],
  "caption": "The caption text."
}
```

- `handle` and `kicker` and `body` and `photo` may be empty strings.
- `photo` is a file name or path to a JPG or PNG. It is used on slide 1 only.
- 3 to 7 slides.
