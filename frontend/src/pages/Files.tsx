import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  Search,
  FileText,
  Trash2,
  MessageSquare,
  Download,
  MoreVertical,
  File,
  CheckCircle,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { uploadFiles, getDocuments } from "@/lib/api";
import { Document } from "@/lib/types";

interface UploadProgress {
  [fileName: string]: { stage: string; status: string; message?: string };
}

const Files = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({});
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: documents, isLoading: isLoadingDocuments } = useQuery<Document[]>({
    queryKey: ["documents"],
    queryFn: () => getDocuments(),
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const filesArray = Array.from(files);

    // Reset progress for new uploads
    const initialProgress: UploadProgress = {};
    filesArray.forEach(file => {
      initialProgress[file.name] = { stage: 'starting', status: 'pending' };
    });
    setUploadProgress(initialProgress);

    await uploadFiles(filesArray, (progress) => {
      setUploadProgress(prev => ({
        ...prev,
        [progress.file_name]: progress,
      }));
      if (progress.stage === 'finished') {
        queryClient.invalidateQueries({ queryKey: ["documents"] });
      }
    });
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case "pdf":
      case "docx":
      case "txt":
      case "xlsx":
        return FileText;
      default:
        return File;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 bg-background/95 backdrop-blur-sm z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/chat" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <MessageSquare className="h-6 w-6 text-primary" />
            <span className="text-xl font-semibold">Context Machine</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/chat">
              <Button variant="outline">Back to Chat</Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div className="space-y-2">
            <h1 className="text-3xl font-bold">Documents</h1>
            <p className="text-muted-foreground">
              Manage and organize your files for AI-powered conversations
            </p>
          </div>

          {/* Upload Section */}
          <Card className="border-2 border-dashed">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center justify-center py-8">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Upload className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Upload Documents</h3>
                <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
                  Drag and drop files here, or click to browse. Supports PDF, DOCX, TXT, and more.
                </p>
                <Button onClick={() => fileInputRef.current?.click()}>Choose Files</Button>
                <input
                  ref={fileInputRef}
                  id="file-upload"
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
            </CardContent>
          </Card>

          {/* Upload Progress */}
          {Object.keys(uploadProgress).length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-2">Uploads</h3>
                <div className="space-y-2">
                  {Object.entries(uploadProgress).map(([fileName, progress]) => (
                    <div key={fileName} className="flex items-center justify-between p-2 rounded-lg bg-secondary/50">
                      <span className="text-sm font-medium">{fileName}</span>
                      <div className="flex items-center gap-2">
                        {progress.status === "success" ? (
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        ) : (
                          <span className="text-xs text-muted-foreground">{progress.message || `${progress.stage}: ${progress.status}`}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Search */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Badge variant="outline" className="text-sm">
              {documents?.length || 0} files
            </Badge>
          </div>

          {/* Documents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoadingDocuments ? (
              <p>Loading...</p>
            ) : (
              (documents && documents.length > 0) ? (
                documents.map((doc) => {
                  const IconComponent = getFileIcon(doc.mime_type);
                  return (
                    <Card key={doc.id} className="group hover:shadow-md transition-all duration-200">
                      <CardContent className="pt-6">
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                            <IconComponent className="h-6 w-6 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-sm truncate mb-1">{doc.title}</h3>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-popover">
                              <DropdownMenuItem
                                onClick={() => {
                                  if (doc.signed_url) {
                                    let viewUrl = doc.signed_url;
                                    const audioMimeTypes = [
                                      'audio/mpeg', // .mp3
                                      'audio/wav',  // .wav
                                      'audio/ogg',  // .ogg
                                      'audio/aac',  // .aac
                                      'audio/flac', // .flac
                                    ];

                                    // Check if it's a DOCX file and use Google Docs Viewer
                                    if (doc.mime_type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                                      viewUrl = `https://docs.google.com/gview?url=${encodeURIComponent(doc.signed_url)}&embedded=true`;
                                    } else if (audioMimeTypes.includes(doc.mime_type)) {
                                      // Audio files can be opened directly by the browser
                                      viewUrl = doc.signed_url;
                                    }
                                    // For other types, default to direct open (browser decides to view or download)
                                    window.open(viewUrl, '_blank');
                                  } else {
                                    console.error('Signed URL not available for view.');
                                  }
                                }}
                              >
                                <Download className="h-4 w-4 mr-2" />
                                View
                              </DropdownMenuItem>
                              <DropdownMenuItem>
                                <MessageSquare className="h-4 w-4 mr-2" />
                                Load in Chat
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardContent>
                      <CardFooter className="pt-0">
                        <Button variant="outline" size="sm" className="w-full">
                          <MessageSquare className="h-3 w-3 mr-2" />
                          Load in Chat
                        </Button>
                      </CardFooter>
                    </Card>
                  );
                })
              ) : (
                <p className="col-span-full text-center text-muted-foreground">No documents found. Upload some to get started!</p>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Files;