# AegisNexus — Adversarial AI Defense Platform

Real-time prompt injection and jailbreak defense system for LLM-integrated applications.
Built as a graduation project at the American University of Madaba (2025).

## ⚠️ Prototype Notice

This is a local proof-of-concept built to demonstrate the AegisNexus BERT 
classifier in action. It is not production-ready.

Known limitations:
- Runs entirely on localhost — requires Ollama installed locally
- Frontend uses hardcoded `http://127.0.0.1:8000` API URLs
- Uses SQLite (no external DB required)
- No HTTPS, rate limiting, or production hardening
- SECRET_KEY must be replaced with a strong random value

---

## The Problem

Large language models (LLMs) are increasingly embedded in sensitive real-world 
environments — healthcare diagnostic tools, legal research assistants, internal 
corporate chatbots, and customer-facing AI products.

This creates a new and largely undefended attack surface: **adversarial prompt attacks**.

Attackers craft inputs designed to:
- **Jailbreak** the model and bypass its safety alignment
- **Inject hidden instructions** that override system prompts
- **Exfiltrate sensitive data** by manipulating the model's context window
- Use **encoded, indirect, or polite phrasing** to evade keyword-based filters
- Chain multiple benign-looking inputs into a **multi-turn attack**

The core problem is that most LLM deployments have no dedicated security layer 
between user input and the model. The model itself is trusted to reject bad inputs — 
but models are not security tools. They are optimized for helpfulness, not adversarial 
robustness.

---

## The Solution

AegisNexus introduces a **dedicated classification gateway** that intercepts every 
prompt before it reaches the LLM.

A fine-tuned BERT-based classifier analyzes the incoming prompt in real time. 
If it is flagged as adversarial, it is blocked immediately and never forwarded 
to the language model. If it is safe, it passes through normally.

This approach treats LLM security the same way network security treats traffic — 
with an explicit inspection layer that operates independently of the model being protected.

User Input
↓
NexusChat Interface
↓
FastAPI Backend
↓
BERT Classifier ──── Adversarial? ──→ BLOCKED
↓ Safe
Ollama LLM
↓
Response → User
---

## Why It Matters for Modern AI Systems

The threat landscape for AI systems is evolving faster than defenses are being built.

**Scale of the problem:**
- Prompt injection is listed in the OWASP Top 10 for LLM Applications (LLM01)
- Jailbreak techniques are actively shared and refined in public communities
- As of 2025, most production LLM deployments have no dedicated input validation layer

**Why standard defenses fall short:**
- Keyword filters are trivially bypassed with synonyms, encoding, or indirect phrasing
- Model-side alignment (RLHF, system prompts) can be overridden by sufficiently crafted inputs
- RAG-based systems introduce additional injection vectors through retrieved documents

**Where AegisNexus fits:**
- Sits at the infrastructure layer — model-agnostic and swappable
- Can protect any LLM behind it: GPT, Llama, Gemma, Mistral, or custom models
- Designed for air-gapped deployment — no cloud dependency, no data leaves the machine
- Modular architecture allows it to scale into a full lifecycle defense system

**EU AI Act relevance:**
The EU AI Act (enforcement begins August 2026) classifies certain LLM applications 
as high-risk systems requiring documented security controls. AegisNexus demonstrates 
the type of input validation layer that high-risk AI deployments will be required to implement.

---

## Security Architecture

AegisNexus was designed with security principles applied at every layer:

**Input layer**
- All prompts pass through the BERT classifier before any processing
- Adversarial prompts are rejected with no model interaction — zero leakage

**Authentication layer**
- JWT-based authentication on all protected API endpoints
- Passwords hashed with bcrypt before storage
- Token expiry enforced on every request

**API layer**
- FastAPI backend with strict Pydantic input validation on all endpoints
- Session ownership verified before any chat history is returned
- CORS configured — restrict `allow_origins` in production

**Model layer**
- BERT classifier runs locally — no prompt data sent to external APIs
- Ollama LLM runs locally — fully air-gapped, zero cloud dependency
- No user prompt is ever logged or stored externally

**Known security limitations (PoC scope):**
- SECRET_KEY must be changed before any non-local deployment
- SQLite is not suitable for multi-user production use
- CORS is set to `*` in the prototype — restrict in production
- No rate limiting on API endpoints
- HTTPS not configured

---

## Classifier Performance

Trained on 900,000+ labeled adversarial prompts with a second patch fine-tuning 
phase using 556 manually curated edge cases targeting polite jailbreaks, encoded 
attacks, and noise-injected inputs.

| Metric | Score |
|---|---|
| Accuracy | 93.5% |
| Adversarial Recall | 89.4% |
| False Positive Rate | < 1.2% |

The low false positive rate was a primary design goal — blocking legitimate prompts 
in a real deployment damages user trust and system utility. The patch fine-tuning 
phase specifically targeted benign prompts that earlier versions misclassified.

---

## Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI + Python |
| Classifier | Fine-tuned BERT (Hugging Face Transformers) |
| LLM | Ollama (local, air-gapped) |
| Authentication | JWT + bcrypt |
| Database | SQLite |
| Frontend | Vanilla JS / HTML / CSS |

---

## Setup

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/aegisnexus
cd aegisnexus
```

### 2. Download the model
Go to: https://huggingface.co/tawfiq00/aegisnexus-bert

Download all 5 files and place them inside `aegisnexus-backend/model/`

Required files:
config.json
model.safetensors
special_tokens_map.json
tokenizer_config.json
vocab.txt

### 3. Configure environment
```bash
cd aegisnexus-backend
cp .env.example .env
```
Open `.env` and set `SECRET_KEY` to any strong random string.

### 4. Install dependencies
```bash
pip install -r requirements.txt
```

### 5. Start Ollama
Make sure Ollama is installed and running locally with your preferred model:
```bash
ollama run gemma:2b-instruct-q4_0
```

### 6. Run the backend
```bash
uvicorn main:app --reload
```

### 7. Open the frontend
Open `html/welcome.html` in your browser.

---

## Model

The BERT classifier is hosted on HuggingFace:
https://huggingface.co/tawfiq00/aegisnexus-bert

---

## Academic Context

Graduation project — American University of Madaba, Computer Science, 2025.