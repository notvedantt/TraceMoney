# Synthetic Indian payment descriptions

The 10,048 entries in descriptions.json are distinct normalized text strings,
derived from 43,807 mapped examples across eight public projects. The file
contains synthetic examples only. It excludes review labels and private bank
statements. Repeated merchants can occur across multiple formats.

[sources.json](sources.json) pins each input file and its SHA-256 and links
to the original MIT notice. The input files were transformed by mapping
categories, removing common reference numbers, dates and payment handles,
excluding conflicting labels and dropping duplicate descriptions. Two
merchant-level sources contribute a single example per distinct merchant
after deduplication. No external code runs during training.

The model loader applies the same feature extraction as inference, excludes
short or conflicting merchant keys and merges overlapping examples with the
project fixtures. See the generated report for final counts.
