# Screenshot Cards

Captures the settings tabs of a SociableKIT widget, places them on the blue background as rounded cards, and writes landing page copy for each one.

## Install (Windows)

1. Install [Google Chrome](https://www.google.com/chrome/).
2. Run `Screenshot-Cards-Setup-<version>.exe`. It is not signed, so Windows may warn you: choose **More info**, then **Run anyway**.
3. Open **Screenshot Cards** and click **Open SociableKIT**. Sign in with your own account in the Chrome window that opens.

To capture several widgets in a row, click **Find my widgets**, tick the ones you want and start. Each widget is saved as a draft when all its sections are captured. Review it, then click **Mark as done**.

To add the finished cards to the SociableKIT admin, open the **Features** tab and pick a widget. Only its features are listed, each with **Copy title**, **Copy description** and **Add feature**. **Add feature** fills in the admin's form with the title, description and image and clicks **Create**, so it is saved to the live product page. **Add all** does this for the whole widget after you confirm, and stops if one is not saved. **Remove from app** takes a feature out of this app only. To delete one from the live product page, click **See or delete on SociableKIT**, find it by its title, slug and image, and click **Delete**. That cannot be undone. Titles that are already in the list are skipped.

Copy is written inside the app. No AI account or API key is needed. To change the wording, edit the patterns in `lib/writer.ts`.

The Blogs tab drafts customer stories and how-to posts the same way. Sentences, widget names and website builder steps are in `lib/blog.ts`. SociableKIT's free plan limits are mentioned there, so update them if the plans change.

A blog plan (.xlsx or .csv) can be uploaded there. It needs a `proposed_title`, `title` or `topic` column; `lib/plan.ts` lists the other columns it understands. Full drafts, tool prices and plan limits are in `lib/topics.ts`; topics it does not know get an outline. The file is read on this computer only.

Screenshots stay in the app's library, on your computer only, until you remove them. Downloaded images go to your Downloads folder.

## Work on it

| Command | What it does |
|---|---|
| `npm run dev` | Run in the browser at http://127.0.0.1:3000 |
| `npm run app` | Run as a desktop app |
| `npm run dist` | Build the installer into `release/` |
| `npm test` | Test the splitting, copy and blog writing |

To send out an update, raise `version` in `package.json` and run `npm run dist` again. Installing it replaces the old version.
