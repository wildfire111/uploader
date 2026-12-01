import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { formatTimestamp } from "@/lib/formatDate";
import {
  cardAliasesList,
  cardColoursList,
  cardNamesList,
  companionsList,
  landsList,
  pointsList,
  reservedList,
} from "@/lib/referenceLists";
import { RefreshButton } from "./RefreshButton";

// Shows what is stored right now, so it must never be served from a cache.
export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    list: cardNamesList,
    title: "Card names",
    noun: "names",
    about: "Every Magic card name, from Scryfall, used to flag a card that doesn't exist. It refreshes itself once it is a day old.",
  },
  {
    list: pointsList,
    title: "Points list",
    noun: "cards",
    about: "The community's points list, from GitHub, used for the points total. It refreshes itself once it is a day old.",
  },
  {
    list: reservedList,
    title: "Reserved List",
    noun: "cards",
    about: "Every Reserved List card, from Scryfall, used to limit a deck with any of them to 7 points. It is fetched once and never refreshes itself; update it here when new Reserved List cards are printed (rare).",
  },
  {
    list: cardAliasesList,
    title: "Flavor names",
    noun: "names",
    about: "Alternate card names printed on some cards (e.g. Universes Beyond), from Scryfall. Decklists may use them; they are checked and published as the card's real name. It refreshes itself once it is a day old.",
  },
  {
    list: companionsList,
    title: "Companions",
    noun: "cards",
    about: "Every card with the companion ability, from Scryfall. A companion in a decklist is checked against it, and a sideboard card on it can be marked as the companion. It refreshes itself once it is a day old.",
  },
  {
    list: landsList,
    title: "Lands",
    noun: "names",
    about: "Every land, from Scryfall, used by the sideboard guide to hide lands by default. It refreshes itself once it is a day old, when someone opens the sideboard guide.",
  },
  {
    list: cardColoursList,
    title: "Card colours",
    noun: "cards",
    about: "Mana cost pips and explicit mana production for every Magic card, from Scryfall's oracle-cards bulk data, used to show a deck's included colours and validate colour names in deck titles. It refreshes itself once it is a day old.",
  },
];

export default async function AdminReferenceDataPage() {
  await requireAdmin();

  const statuses = await Promise.all(SECTIONS.map((section) => section.list.status()));

  return (
    <main className="mx-auto max-w-3xl">
      <p>
        <Link href="/">&larr; Events</Link>
      </p>
      <div className="page-header">
        <h1>Reference Data</h1>
      </div>
      <p>
        Lists the decklist checks use. Each is fetched when an event page is opened and it is missing or a day old (the Reserved List is
        fetched once), behind a popup that holds the page until it is done. A refresh that fails is not
        tried again for an hour. The buttons wait while the list is fetched.
      </p>

      {SECTIONS.map((section, i) => {
        const status = statuses[i];
        return (
          <section key={section.list.name}>
            {i > 0 ? <hr className="my-8 border-t-2 border-muted" /> : null}
            <h2>{section.title}</h2>
            <p>
              {section.about}{" "}
              {status ? (
                <>
                  {status.count.toLocaleString("en-AU")} {section.noun}, last updated{" "}
                  {formatTimestamp(status.fetchedAt)}.
                </>
              ) : (
                <strong>Not loaded yet.</strong>
              )}
            </p>
            <RefreshButton name={section.list.name} noun={section.noun} />
          </section>
        );
      })}
    </main>
  );
}
