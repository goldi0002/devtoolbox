import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const CRON_UNIX_QUARTZ_CONVERTER_META: ToolMeta = {
  slug: 'cron-unix-quartz-converter',
  name: 'Cron Unix ⇄ Quartz Converter',
  category: 'data-tools',
  tag: 'Cron Convert',
  icon: 'GitCompare',
  description: 'Convert 5-field Unix cron expressions to Quartz and Quartz.NET format and back, with notes on what changed and the next runs compared side by side.',
  keywords: ['cron', 'quartz', 'quartz.net', 'unix cron', 'crontab', 'convert', 'converter', 'cron to quartz', 'quartz to cron', 'scheduler'],
  status: 'stable',
  isNew: true,
  complexity: 'simple',
  toolComponent: lazy(() => import('../../components/tools/data-tools/CronUnixQuartzConverter')),
  about: {
    summary:
      'The Cron Unix ⇄ Quartz Converter rewrites a crontab schedule as a Quartz cron expression, or a Quartz expression as a crontab line. It detects the format from the number of fields, explains every change it makes and lists the next five runs of both expressions so you can confirm they match.',
    useCases: [
      'Moving a Linux crontab or Kubernetes CronJob schedule into a Quartz.NET or Java Quartz trigger.',
      'Turning a Quartz trigger into a crontab line, a GitHub Actions schedule or another 5-field scheduler.',
      'Checking that a hand-converted expression fires at the same times as the original.',
    ],
    features: [
      'Detects Unix (5 fields or @daily-style macros) and Quartz (6 or 7 fields) automatically, or lets you pick the direction.',
      'Adds or removes the seconds field, swaps * for ? in the right day field and writes weekdays as names to avoid the Sunday 0 vs 1 mix-up.',
      'Splits a Unix schedule that sets both day of month and day of week into the two Quartz triggers it needs.',
      'Explains why a Quartz schedule cannot be converted when it uses L, W, #, a year or more than one run per minute.',
    ],
    tip: 'Compare the two run lists under the result: if they are identical, the conversion is exact.',
  },
  seo: {
    title: 'Cron Unix ⇄ Quartz Converter: Free Online Cron Converter | ToolBox4Devs',
    description:
      'Convert Unix cron to Quartz.NET cron and back. Adds or drops seconds, handles ? and weekday numbering, and compares the next runs of both expressions online.',
  },
  guide: {
    sections: [
      {
        heading: 'What changes between Unix cron and Quartz cron?',
        paragraphs: [
          'A Unix crontab line has five fields: minute, hour, day of month, month and day of week. Quartz adds a **seconds** field in front, accepts an optional **year** at the end, numbers Sunday as 1 instead of 0, and requires a `?` in one of the two day fields. So the Unix schedule `30 9 * * 1-5` (09:30 on weekdays) becomes `0 30 9 ? * MON-FRI` in Quartz. The converter writes weekdays as names so the numbering difference cannot cause an off-by-one bug.',
          'Some schedules do not map one to one. In Unix cron, setting both day fields means "either one matches", which Quartz cannot express in a single trigger, so the converter returns two Quartz expressions. Going the other way, Quartz features such as `L` (last day), `W` (nearest weekday), `#` (n-th weekday), a year, or a seconds field that fires several times a minute have no crontab equivalent, and the tool says so instead of guessing. To explore a Quartz schedule in detail, open the [Quartz.NET Cron Expression Builder](/quartz-cron-builder).',
        ],
        table: {
          head: ['Unix cron', 'Quartz', 'What changed'],
          rows: [
            ['30 9 * * 1-5', '0 30 9 ? * MON-FRI', 'Seconds added, day of month becomes ?, weekdays as names'],
            ['*/15 * * * *', '0 */15 * * * ?', 'Seconds added, day of week becomes ?'],
            ['@daily', '0 0 0 * * ?', 'Macro expanded to 0 0 * * * first'],
            ['2-59/5 * * * *', '0 2-59/5 * * * ?', 'Seconds added; Quartz also accepts 2/5 for "from minute 2, every 5"'],
          ],
        },
      },
    ],
    steps: [
      { name: 'Paste an expression', text: 'Enter a Unix cron line (5 fields or a macro such as @daily) or a Quartz expression (6 or 7 fields). The format is detected for you.' },
      { name: 'Pick a direction if needed', text: 'Leave "Detect" on, or force Unix → Quartz or Quartz → Unix.' },
      { name: 'Copy the result', text: 'The converted expression appears with a copy button. A schedule that needs two Quartz triggers shows both.' },
      { name: 'Check the notes and runs', text: 'Read what changed, then compare the next five runs of the input and the result to confirm they fire at the same times.' },
    ],
    faqs: [
      {
        question: 'How do I convert a Unix cron expression to Quartz?',
        answer:
          'Add 0 as the seconds field at the start, put ? in whichever day field is not restricted, and write the day of week with names (or add 1 to each number, since Quartz counts Sunday as 1). This tool does all three and checks the result.',
      },
      {
        question: 'Why do I get two Quartz expressions?',
        answer:
          'Your Unix schedule restricts both day of month and day of week, so cron runs it when either matches. Quartz cannot combine both in one expression, so you need two triggers, for example 0 0 0 1 * ? and 0 0 0 ? * MON for 0 0 1 * 1.',
      },
      {
        question: 'Why can a Quartz expression not be converted to Unix cron?',
        answer:
          'Standard cron has no seconds, no year and no L, W or # characters. A Quartz schedule that relies on any of those, or fires more than once a minute, has no exact crontab equivalent.',
      },
      {
        question: 'What happens to a Quartz seconds value such as 15?',
        answer:
          'Unix cron always runs at second 0, so 15 0 6 ? * MON becomes 0 6 * * MON and the tool notes that the job will run 15 seconds earlier.',
      },
    ],
    example: {
      title: 'Convert a weekday crontab schedule to Quartz.NET.',
      input: '30 9 * * 1-5',
      output: '0 30 9 ? * MON-FRI',
      inputLabel: 'Unix cron',
      outputLabel: 'Quartz cron',
    },
  },
}
