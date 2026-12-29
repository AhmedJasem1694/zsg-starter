/**
 * Security.
 *
 * Four statements, set as a plain list rather than cards, because a security
 * section that looks like a feature grid reads as marketing. No badges, no
 * shields, no certification marks: the page has none to show.
 *
 * What is NOT here, and why, is documented on SECURITY in content/homepage.ts.
 * Read that before adding a line.
 */

import { motion } from "framer-motion";
import { SECURITY } from "../../content/homepage";
import { Section } from "./Section";
import { rise, staggerContainer, staggerItem } from "./motion";

export function SecuritySection() {
  return (
    <Section copy={SECURITY} tone="dark">
      <motion.ul
        className="mt-10 max-w-2xl space-y-4"
        variants={staggerContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
      >
        {SECURITY.items.map((item) => (
          <motion.li
            key={item}
            className="pl-5 border-l border-rule-deep text-base text-band-deep-muted leading-relaxed"
            variants={staggerItem}
          >
            {item}
          </motion.li>
        ))}
      </motion.ul>

      <motion.p className="mt-10 text-sm text-band-deep-muted" {...rise(0.08)}>
        <a
          href={`mailto:${SECURITY.contactEmail}`}
          className="text-band-deep-muted hover:text-band-deep-ink transition-colors underline underline-offset-4 decoration-band-deep-muted hover:decoration-band-deep-muted"
        >
          {SECURITY.note}
        </a>
      </motion.p>
    </Section>
  );
}
