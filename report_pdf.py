"""Render a self-contained review report to PDF without fetching assets."""
import sys

from weasyprint import HTML


def deny_resource(url, *args, **kwargs):
    raise ValueError("External resources are unavailable in review reports")


def render_report(markup):
    return HTML(string=markup, url_fetcher=deny_resource).write_pdf()


if __name__ == "__main__":
    sys.stdout.buffer.write(render_report(sys.stdin.buffer.read().decode("utf-8")))
