# 📝 EduFeedback: Blockchain-Powered Immutable Student Feedback System

Welcome to EduFeedback, a Web3 platform addressing the real-world problem of ineffective course feedback in education systems! Traditional feedback mechanisms often lack transparency, anonymity, and immutability, leading to biased or ignored student input and stagnant curricula. Using the Stacks blockchain and Clarity smart contracts, EduFeedback enables students to submit anonymized reviews that are aggregated immutably. Educators and administrators can use these insights for data-driven curriculum updates, ensuring continuous improvement while protecting student privacy and preventing tampering.

## ✨ Features

🔒 Anonymized review submission to encourage honest feedback  
📊 Immutable aggregation of reviews for transparent analytics  
🔄 Automated triggers for curriculum update proposals based on thresholds  
🗳️ Voting mechanism for educators on proposed changes  
📈 Dashboard for viewing aggregated metrics like satisfaction scores and common themes  
🚫 Anti-spam measures to ensure genuine feedback  
🔐 Access controls for verified students and educators  
📅 Time-locked reviews to align with course timelines  

## 🛠 How It Works

EduFeedback leverages the Stacks blockchain for secure, decentralized feedback loops. Students submit reviews anonymously, which are hashed and aggregated on-chain. When aggregation reaches certain thresholds (e.g., low satisfaction), it triggers update proposals. Educators vote on changes, and approved updates are recorded immutably. The system uses 7 smart contracts to manage the process end-to-end, ensuring trust and efficiency.

### Key Smart Contracts
1. **StudentVerifier**: Verifies student eligibility (e.g., via enrollment proofs) without revealing identities, enabling anonymized participation.  
2. **ReviewSubmitter**: Handles submission of anonymized reviews, storing hashed content with metadata like course ID and ratings.  
3. **AnonymizerMixer**: Uses zero-knowledge proofs or mixing techniques to further anonymize submissions before aggregation.  
4. **FeedbackAggregator**: Aggregates reviews by course, computing metrics like average scores, sentiment analysis hashes, and keyword frequencies immutably.  
5. **UpdateProposer**: Triggers proposals for curriculum changes when aggregation data meets predefined thresholds (e.g., <70% satisfaction).  
6. **EducatorDAO**: Manages educator registrations and voting on proposals, using token-weighted governance for fair decision-making.  
7. **CurriculumLedger**: Records approved updates immutably, tracking version history of curricula with timestamps and change logs.

### For Students
- Get verified anonymously via StudentVerifier (e.g., submit a zero-knowledge proof of enrollment).  
- Submit a review through ReviewSubmitter: Provide ratings, comments (hashed for privacy), and course details.  
- Your input is mixed in AnonymizerMixer to break linkability.  
- View aggregated results (without individual details) via FeedbackAggregator queries.  

Boom! Your feedback contributes to real, immutable improvements without risking your identity.

### For Educators/Administrators
- Register in EducatorDAO to participate in governance.  
- Monitor aggregated data from FeedbackAggregator to identify pain points.  
- When UpdateProposer triggers a proposal, vote on it via EducatorDAO.  
- Approved changes are logged in CurriculumLedger for transparent auditing.  

### For Verifiers/Auditors
- Query FeedbackAggregator for overall metrics and trends.  
- Use get-proposal-details in UpdateProposer to review triggered suggestions.  
- Verify update history with CurriculumLedger to ensure no unauthorized changes.  

This system promotes a continuous, trustless feedback loop, solving issues like feedback fatigue and administrative bias in education.