"""Render the held-out confusion matrix as a dependency-free SVG."""
from html import escape


def matrix_svg(report):
    labels = report["labels"]
    matrix = report["grouped"]["confusion_matrix"]
    cells = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="1150" height="1050" viewBox="0 0 1150 1050" role="img">',
        '<title>Out-of-fold category predictions on synthetic descriptions</title>',
        '<desc>Rows show true categories and columns predictions. Darker cells indicate higher row percentages.</desc>',
        '<rect width="1150" height="1050" fill="#fafaf8"/>',
        '<g font-family="sans-serif" fill="#0f2137">',
        '<text x="30" y="44" font-weight="bold" font-size="24">Where the classifier makes mistakes</text>',
        '<text x="30" y="74" font-size="15">Actual category down the left · Predicted category across the top · Counts shaded by row share</text>',
    ]
    for i, name in enumerate(labels):
        x, y = 206 + 56*i, 225 + 49*i
        cells.append(f'<text x="190" y="{y+6}" text-anchor="end">{escape(name)}</text>')
        cells.append(f'<text transform="translate({x+23} 190) rotate(-45)" font-size="14">{escape(name)}</text>')
        for j, count in enumerate(matrix[i]):
            share = count / sum(matrix[i])
            pos = 206 + 56*j
            color = "#fff" if share >= 0.55 else "#0f2137"
            cells.append(f'<rect x="{pos}" y="{y-23}" width="53" height="46" rx="5" '
                         f'fill="#1549a3" fill-opacity="{0.04 + share * 0.96:.3f}"/>')
            if count:
                cells.append(f'<text x="{pos+26}" y="{y+5}" text-anchor="middle" fill="{color}">{count}</text>')
    cells.append('<text x="30" y="1024" font-size="14">Five grouped folds · Model only · Blank cells are zero · Diagonal cells are correct predictions</text>')
    cells.append('</g></svg>')
    return "\n".join(cells) + "\n"
