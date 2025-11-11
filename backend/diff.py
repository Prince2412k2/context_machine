import os
from groq import Groq
import subprocess

from httpx import get

GROQ_API = os.environ.get("GROQ_API")
groq = Groq(api_key=GROQ_API)

RAG_PROMPT = """
You are an intelligent and helpful AI assistant. Your goal is to provide accurate and concise summary of provided git diff.
    you must provide what changed, how it changed and why that was changed. if there is a bug. or diff was created to fix a bug
diff: {context}
"""


def ask(context: str):
    """
    Streams model responses token-by-token from Groq.
    Yields each content chunk as soon as it arrives.
    """

    prompt = RAG_PROMPT.format(context=context)
    out = groq.chat.completions.create(
        messages=[
            {"role": "user", "content": prompt},
        ],
        stream=True,
        model="llama-3.1-8b-instant",
    )
    return out


def get_diff():
    out = subprocess.run(
        ["git", "diff", "HEAD~1", "HEAD"], capture_output=True, text=True, check=True
    )
    return out.stdout


def main():
    diff = get_diff()
    for i in ask(diff):
        print(i.choices[0].delta.content, end="")


main()
