import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { FileText, MessageSquare, Upload, Zap } from "lucide-react";

const Landing = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-primary" />
            <span className="text-xl font-semibold text-foreground">Context Machine</span>
          </div>
          <Link to="/auth">
            <Button variant="outline">Sign In</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-24 md:py-32">
        <div className="max-w-3xl mx-auto text-center space-y-8">
          <h1 className="text-5xl md:text-6xl font-bold text-foreground tracking-tight">
            Chat with your documents, naturally
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Upload your files, build context, and get instant answers. Context Machine combines file management with AI-powered conversations.
          </p>
          <div className="flex gap-4 justify-center">
            <Link to="/auth">
              <Button size="lg" className="text-base">
                Get Started
              </Button>
            </Link>
            <Link to="/auth">
              <Button size="lg" variant="outline" className="text-base">
                Learn More
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          <div className="space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-secondary flex items-center justify-center">
              <Upload className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold text-foreground">Upload & Organize</h3>
            <p className="text-muted-foreground">
              Drag and drop your documents. Keep everything organized in one place with smart file management.
            </p>
          </div>

          <div className="space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-secondary flex items-center justify-center">
              <MessageSquare className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold text-foreground">Context-Aware Chat</h3>
            <p className="text-muted-foreground">
              Load any document into conversation. Ask questions and get answers grounded in your files.
            </p>
          </div>

          <div className="space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-secondary flex items-center justify-center">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-xl font-semibold text-foreground">Instant Insights</h3>
            <p className="text-muted-foreground">
              Get real-time responses powered by advanced RAG. Your knowledge base, instantly accessible.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-3xl mx-auto text-center space-y-6 bg-secondary rounded-2xl p-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            Ready to transform how you work with documents?
          </h2>
          <p className="text-lg text-muted-foreground">
            Start chatting with your files today. No credit card required.
          </p>
          <Link to="/auth">
            <Button size="lg" className="text-base">
              Start Free
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="container mx-auto px-4 py-8 text-center text-sm text-muted-foreground">
          © 2025 Context Machine. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default Landing;
